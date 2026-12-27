use portablemc::{base, fabric, forge, moj};
use std::collections::HashSet;
use std::panic::{self, AssertUnwindSafe};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter};

static CANCEL: AtomicBool = AtomicBool::new(false);

struct Cancelled;

#[tauri::command]
fn cancel() {
    CANCEL.store(true, Ordering::SeqCst);
}

struct Progress {
    app: AppHandle,
    last: u64,
}

impl moj::Handler for Progress {
    fn on_event(&mut self, event: moj::Event) {
        if CANCEL.load(Ordering::SeqCst) {
            panic::resume_unwind(Box::new(Cancelled));
        }
        if let moj::Event::Base(base::Event::DownloadProgress { size, total_size, .. }) = event {
            let percent = (size as u64 * 100 / (total_size as u64).max(1)).min(100);
            if percent != self.last {
                self.last = percent;
                let _ = self.app.emit("progress", percent);
            }
        }
    }
}

impl fabric::Handler for Progress {
    fn on_event(&mut self, event: fabric::Event) {
        if let fabric::Event::Mojang(event) = event {
            moj::Handler::on_event(self, event);
        }
    }
}

impl forge::Handler for Progress {
    fn on_event(&mut self, event: forge::Event) {
        if let forge::Event::Mojang(event) = event {
            moj::Handler::on_event(self, event);
        }
    }
}

fn fabric_supported(loader: fabric::Loader) -> HashSet<String> {
    fabric::Api::new(loader)
        .request_game_versions()
        .map(|list| list.iter().map(|v| v.name().to_string()).collect())
        .unwrap_or_default()
}

fn forge_supported(loader: forge::Loader) -> HashSet<String> {
    forge::Repo::request(loader)
        .map(|repo| repo.iter().map(|v| v.game_version().to_string()).collect())
        .unwrap_or_default()
}

// Meta Quilt не помечает стабильные сборки, поэтому выбираем старшую по номеру сами.
fn newest_quilt_loader(game_version: &str) -> Result<String, String> {
    let api = fabric::Api::new(fabric::Loader::Quilt);
    let versions = api
        .request_loader_versions(Some(game_version))
        .map_err(|e| e.to_string())?;
    let newest = versions
        .iter()
        .filter_map(|v| {
            let key: Option<Vec<u32>> = v.name().split('.').map(|p| p.parse().ok()).collect();
            Some((key?, v.name().to_string()))
        })
        .max_by(|a, b| a.0.cmp(&b.0))
        .map(|(_, name)| name);
    newest.ok_or_else(|| "err.quilt_no_stable".to_string())
}

fn optifine_versions() -> Vec<String> {
    let Some(dir) = base::default_main_dir() else {
        return Vec::new();
    };
    let Ok(entries) = std::fs::read_dir(dir.join("versions")) else {
        return Vec::new();
    };
    let mut names: Vec<String> = entries
        .filter_map(|entry| entry.ok()?.file_name().into_string().ok())
        .filter(|name| name.contains("OptiFine"))
        .collect();
    names.sort();
    names
}

// Подпись в списке: "OptiFine 1.12.2" для папки "OptiFine 1.12.2" и "OptiFine 1.12.2-OptiFine_HD" для "1.12.2-OptiFine_HD".
fn optifine_label(folder: &str) -> String {
    if folder.starts_with("OptiFine") {
        folder.to_string()
    } else {
        format!("OptiFine {folder}")
    }
}

// Установщик OptiFine пишет в профиль "type": "modified", а portablemc такого типа не знает.
fn fix_optifine_profile(dir: &std::path::Path, folder: &str) -> Result<(), String> {
    let path = dir.join("versions").join(folder).join(format!("{folder}.json"));
    let Ok(text) = std::fs::read_to_string(&path) else {
        return Ok(());
    };
    let mut json: serde_json::Value = serde_json::from_str(&text).map_err(|e| e.to_string())?;
    if json.get("type").and_then(|t| t.as_str()) == Some("modified") {
        std::fs::write(path.with_extension("json.bak"), &text).map_err(|e| e.to_string())?;
        json["type"] = serde_json::Value::String("release".into());
        let out = serde_json::to_string_pretty(&json).map_err(|e| e.to_string())?;
        std::fs::write(&path, out).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn optifine_matches(mc: &str, folder: &str) -> bool {
    // Бывают две формы имени: "1.12.2-OptiFine_HD_U_G5" и "OptiFine 1.12.2".
    let version_part = match folder.strip_prefix("OptiFine") {
        Some(rest) => rest.trim_start_matches(|c: char| c == '-' || c == '_' || c == ' '),
        None => folder,
    };
    version_part == mc
        || version_part
            .strip_prefix(mc)
            .and_then(|rest| rest.chars().next())
            .is_some_and(|c| c == '-' || c == '_' || c == ' ')
}

#[tauri::command]
async fn list_versions(all: bool) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let manifest = moj::Manifest::request(()).map_err(|e| e.to_string())?;
        let loaders = [
            ("Fabric", fabric_supported(fabric::Loader::Fabric)),
            ("Quilt", fabric_supported(fabric::Loader::Quilt)),
            ("Forge", forge_supported(forge::Loader::Forge)),
            ("NeoForge", forge_supported(forge::Loader::NeoForge)),
        ];
        let installed = optifine_versions();
        let mut used = vec![false; installed.len()];

        let mut entries = Vec::new();
        for v in manifest.iter() {
            let release = matches!(v.channel(), base::VersionChannel::Release);
            if !release && !all {
                continue;
            }
            entries.push(format!("Vanilla {}", v.name()));
            for (label, supported) in &loaders {
                if supported.contains(v.name()) {
                    entries.push(format!("{label} {}", v.name()));
                }
            }
            for (i, name) in installed.iter().enumerate() {
                if optifine_matches(v.name(), name) {
                    used[i] = true;
                    entries.push(optifine_label(name));
                }
            }
        }

        let leftover: Vec<String> = installed
            .iter()
            .enumerate()
            .filter(|(i, _)| !used[*i])
            .map(|(_, name)| optifine_label(name))
            .collect();
        let mut result = leftover;
        result.extend(entries);
        Ok(result)
    })
    .await
    .map_err(|e| e.to_string())?
}

// Версия Minecraft из имени профиля: "1.12.2", "1.12.2-OptiFine_HD" или "OptiFine 1.12.2".
fn mc_version_of(version: &str) -> Option<String> {
    let rest = version.strip_prefix("OptiFine").unwrap_or(version);
    let rest = rest.trim_start_matches(|c: char| c == ' ' || c == '-' || c == '_');
    let mc: String = rest.chars().take_while(|c| c.is_ascii_digit() || *c == '.').collect();
    (!mc.is_empty()).then_some(mc)
}

fn get_json(url: &str) -> Result<serde_json::Value, String> {
    let response = ureq::get(url).call().map_err(|e| e.to_string())?;
    serde_json::from_reader(response.into_reader()).map_err(|e| e.to_string())
}

struct JavaNeed {
    major: u32,
    // Версии до 1.19 не имеют ARM-библиотек для Mac, им нужна Java x86 (через Rosetta).
    x86_only_natives: bool,
}

fn read_local_profile(name: &str) -> Option<serde_json::Value> {
    let dir = base::default_main_dir()?.join("versions").join(name);
    let text = std::fs::read_to_string(dir.join(format!("{name}.json"))).ok()?;
    serde_json::from_str(&text).ok()
}

// Имя версии Minecraft, на которой основан запуск.
fn game_version_for(loader: &str, version: &str) -> Result<String, String> {
    if loader != "optifine" {
        return Ok(version.to_string());
    }
    let prefixed = format!("OptiFine {version}");
    let profile = read_local_profile(&prefixed).or_else(|| read_local_profile(version));
    if let Some(parent) = profile.as_ref().and_then(|p| p["inheritsFrom"].as_str()) {
        return Ok(parent.to_string());
    }
    mc_version_of(version).ok_or_else(|| "err.mc_version_unknown".to_string())
}

// Рекомендуемая Mojang Java (javaVersion.majorVersion). Сначала смотрим уже скачанный профиль,
// чтобы установленные версии запускались без сети.
fn required_java(mc: &str) -> Result<JavaNeed, String> {
    let meta = match read_local_profile(mc) {
        Some(meta) => meta,
        None => {
            let manifest =
                get_json("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")?;
            let url = manifest["versions"]
                .as_array()
                .and_then(|list| list.iter().find(|v| v["id"].as_str() == Some(mc)))
                .and_then(|v| v["url"].as_str())
                .ok_or_else(|| format!("err.mc_not_in_manifest|{mc}"))?;
            get_json(url)?
        }
    };
    Ok(JavaNeed {
        // Старые версии не указывают javaVersion, для них Java 8.
        major: meta["javaVersion"]["majorVersion"].as_u64().unwrap_or(8) as u32,
        // 1.19 вышла 2022-06-07.
        x86_only_natives: meta["releaseTime"].as_str().is_some_and(|t| t < "2022-06-07"),
    })
}

// Ищет bin/java внутри распакованного JDK (на macOS путь вида Contents/Home/bin/java).
fn find_java(dir: &std::path::Path, depth: u32) -> Option<std::path::PathBuf> {
    if depth > 4 {
        return None;
    }
    for entry in std::fs::read_dir(dir).ok()?.flatten() {
        let path = entry.path();
        if path.is_dir() {
            if path.file_name().and_then(|n| n.to_str()) == Some("bin") {
                let java = path.join("java");
                if java.is_file() {
                    return Some(java);
                }
            }
            if let Some(found) = find_java(&path, depth + 1) {
                return Some(found);
            }
        }
    }
    None
}

// Скачивает Liberica JDK нужной версии с BellSoft, если её ещё нет, и возвращает путь к java.
fn ensure_liberica(need: &JavaNeed) -> Result<std::path::PathBuf, String> {
    let major = need.major;
    let base_dir = base::default_main_dir().ok_or("err.no_game_dir")?;
    let runtime_dir = base_dir.join("runtime");
    let os = if cfg!(target_os = "macos") { "macos" } else { "linux" };
    let arm = std::env::consts::ARCH == "aarch64" && !(os == "macos" && need.x86_only_natives);
    let arch = if arm { "arm" } else { "x86" };
    let dir_name = format!("liberica-{major}-{arch}");
    let root = runtime_dir.join(&dir_name);
    // Маркер "ok" появляется только после успешной распаковки.
    if root.join("ok").is_file() {
        if let Some(java) = find_java(&root, 0) {
            return Ok(java);
        }
    }

    let list_url = format!(
        "https://api.bell-sw.com/v1/liberica/releases?version-feature={major}&version-modifier=latest&bitness=64&os={os}&arch={arch}&package-type=tar.gz&bundle-type=jdk"
    );
    let response = ureq::get(&list_url).call().map_err(|e| e.to_string())?;
    let releases: Vec<serde_json::Value> =
        serde_json::from_reader(response.into_reader()).map_err(|e| e.to_string())?;
    let needle = format!("bellsoft-jdk{major}");
    let url = releases
        .iter()
        .filter_map(|r| r.get("downloadUrl")?.as_str())
        .find(|u| u.contains(&needle))
        .ok_or_else(|| format!("err.bellsoft_no_java|{major}"))?;

    // Распаковываем во временную папку, чтобы оборванная загрузка не выглядела готовой.
    let part = runtime_dir.join(format!("{dir_name}.part"));
    let _ = std::fs::remove_dir_all(&part);
    std::fs::create_dir_all(&part).map_err(|e| e.to_string())?;
    let reader = ureq::get(url).call().map_err(|e| e.to_string())?.into_reader();
    tar::Archive::new(flate2::read::GzDecoder::new(reader))
        .unpack(&part)
        .map_err(|e| e.to_string())?;
    let _ = std::fs::remove_dir_all(&root);
    std::fs::rename(&part, &root).map_err(|e| e.to_string())?;
    std::fs::write(root.join("ok"), url).map_err(|e| e.to_string())?;

    find_java(&root, 0).ok_or_else(|| "err.liberica_no_java".to_string())
}

// Выбор Java из настроек: авто (Liberica, потом Mojang), системная или указанный вручную путь.
fn java_policy(
    mode: &str,
    custom: Option<&str>,
    loader: &str,
    version: &str,
) -> Result<base::JvmPolicy, String> {
    match mode {
        "system" => Ok(base::JvmPolicy::System),
        "custom" => {
            let path = std::path::PathBuf::from(custom.unwrap_or("").trim());
            if !path.is_file() {
                return Err(format!("err.java_path_missing|{}", path.display()));
            }
            Ok(base::JvmPolicy::Static(path))
        }
        _ => {
            if cfg!(target_os = "windows") {
                return Ok(base::JvmPolicy::SystemThenMojang);
            }
            let java = game_version_for(loader, version)
                .and_then(|mc| required_java(&mc))
                .and_then(|need| ensure_liberica(&need));
            Ok(match java {
                Ok(path) => base::JvmPolicy::Static(path),
                Err(e) => {
                    eprintln!("Liberica недоступна, беру Java от Mojang: {e}");
                    base::JvmPolicy::Mojang
                }
            })
        }
    }
}

// Java и папка игры. libraries, assets и versions остаются общими.
fn apply_jvm(installer: &mut base::Installer, java: &base::JvmPolicy, game_dir: &std::path::Path) {
    installer.set_jvm_policy(java.clone());
    installer.set_mc_dir(game_dir);
}

fn install(
    loader: &str,
    version: String,
    username: String,
    progress: Progress,
    java: base::JvmPolicy,
) -> Result<base::Game, String> {
    // Своя папка игры на каждую пару "загрузчик + версия": моды не смешиваются.
    let game_dir = base::default_main_dir()
        .ok_or("err.no_game_dir")?
        .join("instances")
        .join(format!("{loader}-{version}"));
    std::fs::create_dir_all(&game_dir).map_err(|e| e.to_string())?;

    match loader {
        "fabric" | "quilt" => {
            let kind = if loader == "quilt" {
                fabric::Loader::Quilt
            } else {
                fabric::Loader::Fabric
            };
            let loader_version = if loader == "quilt" {
                fabric::LoaderVersion::Name(newest_quilt_loader(&version)?)
            } else {
                fabric::LoaderVersion::Stable
            };
            let mut installer = fabric::Installer::new(kind, version, loader_version);
            installer.mojang_mut().set_auth_offline_username(username);
            apply_jvm(installer.mojang_mut().base_mut(), &java, &game_dir);
            installer.install(progress).map_err(|e| e.to_string())
        }
        "forge" | "neoforge" => {
            let kind = if loader == "neoforge" {
                forge::Loader::NeoForge
            } else {
                forge::Loader::Forge
            };
            let repo = forge::Repo::request(kind).map_err(|e| e.to_string())?;
            let name = repo
                .find_latest(&version, true)
                .or_else(|| repo.find_latest(&version, false))
                .ok_or("err.forge_no_loader")?
                .name()
                .to_string();
            let mut installer = forge::Installer::new(kind, name);
            installer.mojang_mut().set_auth_offline_username(username);
            apply_jvm(installer.mojang_mut().base_mut(), &java, &game_dir);
            installer.install(progress).map_err(|e| e.to_string())
        }
        "optifine" => {
            // Подпись "OptiFine 1.12.2" может соответствовать папке "OptiFine 1.12.2" или "1.12.2".
            let dir = base::default_main_dir().ok_or("err.no_game_dir")?;
            let prefixed = format!("OptiFine {version}");
            let folder = if dir.join("versions").join(&prefixed).is_dir() {
                prefixed
            } else {
                version
            };
            fix_optifine_profile(dir, &folder)?;
            let mut installer = moj::Installer::new(folder);
            installer.set_auth_offline_username(username);
            apply_jvm(installer.base_mut(), &java, &game_dir);
            installer.install(progress).map_err(|e| e.to_string())
        }
        _ => {
            let mut installer = moj::Installer::new(version);
            installer.set_auth_offline_username(username);
            apply_jvm(installer.base_mut(), &java, &game_dir);
            installer.install(progress).map_err(|e| e.to_string())
        }
    }
}

#[tauri::command]
async fn play(
    app: AppHandle,
    username: String,
    version: String,
    memory: u32,
    loader: String,
    java_mode: String,
    java_path: Option<String>,
    jvm_args: String,
) -> Result<bool, String> {
    let memory = memory.max(1);
    CANCEL.store(false, Ordering::SeqCst);
    tauri::async_runtime::spawn_blocking(move || {
        let policy = java_policy(&java_mode, java_path.as_deref(), &loader, &version)?;
        let progress = Progress { app, last: u64::MAX };

        let result = panic::catch_unwind(AssertUnwindSafe(|| {
            install(&loader, version, username, progress, policy)
        }));
        let mut game = match result {
            Ok(game) => game?,
            Err(cause) if cause.is::<Cancelled>() => return Ok(false),
            Err(cause) => panic::resume_unwind(cause),
        };
        if CANCEL.load(Ordering::SeqCst) {
            return Ok(false);
        }
        game.jvm_args.push(format!("-Xmx{memory}G"));
        // Аргументы пользователя идут после -Xmx, поэтому могут его переопределить.
        game.jvm_args.extend(jvm_args.split_whitespace().map(str::to_string));
        game.spawn().map_err(|e| e.to_string())?;
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn open_game_dir() -> Result<(), String> {
    let dir = base::default_main_dir().ok_or("err.no_game_dir")?;
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let profiles = dir.join("launcher_profiles.json");
    if !profiles.exists() {
        std::fs::write(profiles, r#"{"profiles":{}}"#).map_err(|e| e.to_string())?;
    }
    let program = if cfg!(target_os = "macos") {
        "open"
    } else if cfg!(target_os = "windows") {
        "explorer"
    } else {
        "xdg-open"
    };
    std::process::Command::new(program)
        .arg(dir)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![list_versions, play, cancel, open_game_dir])
        .run(tauri::generate_context!())
        .expect("не удалось запустить приложение");
}
