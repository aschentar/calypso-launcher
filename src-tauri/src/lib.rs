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

// Meta does not mark stable Quilt builds, so the highest version number is picked here.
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

// List label: "OptiFine 1.12.2" for folder "OptiFine 1.12.2", and "OptiFine 1.12.2-OptiFine_HD" for folder "1.12.2-OptiFine_HD".
fn optifine_label(folder: &str) -> String {
    if folder.starts_with("OptiFine") {
        folder.to_string()
    } else {
        format!("OptiFine {folder}")
    }
}

// The OptiFine installer writes "type": "modified" into the profile, which portablemc does not recognize.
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
    // Two name forms exist: "1.12.2-OptiFine_HD_U_G5" and "OptiFine 1.12.2".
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

// Minecraft version from a profile name: "1.12.2", "1.12.2-OptiFine_HD" or "OptiFine 1.12.2".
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
    // Versions before 1.19 have no ARM libraries for Mac and need x86 Java (via Rosetta).
    x86_only_natives: bool,
}

fn read_local_profile(name: &str) -> Option<serde_json::Value> {
    let dir = base::default_main_dir()?.join("versions").join(name);
    let text = std::fs::read_to_string(dir.join(format!("{name}.json"))).ok()?;
    serde_json::from_str(&text).ok()
}

// Minecraft version that the launch is based on.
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

// Mojang's recommended Java (javaVersion.majorVersion). The local profile is checked first,
// so installed versions launch without a network connection.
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
        // Old versions do not declare javaVersion; they use Java 8.
        major: meta["javaVersion"]["majorVersion"].as_u64().unwrap_or(8) as u32,
        // 1.19 was released on 2022-06-07.
        x86_only_natives: meta["releaseTime"].as_str().is_some_and(|t| t < "2022-06-07"),
    })
}

// Finds bin/java inside an unpacked JDK (on macOS the path looks like Contents/Home/bin/java).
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

// Downloads the Liberica JDK for this version from BellSoft if it is missing, and returns the path to java.
fn ensure_liberica(need: &JavaNeed) -> Result<std::path::PathBuf, String> {
    let major = need.major;
    let base_dir = base::default_main_dir().ok_or("err.no_game_dir")?;
    let runtime_dir = base_dir.join("runtime");
    let os = if cfg!(target_os = "macos") { "macos" } else { "linux" };
    let arm = std::env::consts::ARCH == "aarch64" && !(os == "macos" && need.x86_only_natives);
    let arch = if arm { "arm" } else { "x86" };
    let dir_name = format!("liberica-{major}-{arch}");
    let root = runtime_dir.join(&dir_name);
    // The "ok" marker is written only after a successful unpack.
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
    use sha1::Digest;
    use std::io::{Read, Write};

    let needle = format!("bellsoft-jdk{major}");
    let entry = releases
        .iter()
        .find(|r| r.get("downloadUrl").and_then(|u| u.as_str()).is_some_and(|u| u.contains(&needle)))
        .ok_or_else(|| format!("err.bellsoft_no_java|{major}"))?;
    let url = entry["downloadUrl"]
        .as_str()
        .ok_or_else(|| format!("err.bellsoft_no_java|{major}"))?;
    // BellSoft lists a SHA-1 for every archive. Without it, or on a mismatch, nothing is unpacked.
    let expected = entry["sha1"].as_str().ok_or("err.liberica_checksum")?;

    // Download to a file first, hashing while it arrives, so the archive is checked before unpacking.
    std::fs::create_dir_all(&runtime_dir).map_err(|e| e.to_string())?;
    let archive = runtime_dir.join(format!("{dir_name}.tar.gz"));
    {
        let mut out = std::fs::File::create(&archive).map_err(|e| e.to_string())?;
        let mut reader = ureq::get(url).call().map_err(|e| e.to_string())?.into_reader();
        let mut hasher = sha1::Sha1::new();
        let mut buf = vec![0u8; 64 * 1024];
        loop {
            let n = reader.read(&mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            hasher.update(&buf[..n]);
            out.write_all(&buf[..n]).map_err(|e| e.to_string())?;
        }
        out.flush().map_err(|e| e.to_string())?;
        let actual = format!("{:x}", hasher.finalize());
        if !actual.eq_ignore_ascii_case(expected) {
            let _ = std::fs::remove_file(&archive);
            return Err("err.liberica_checksum".to_string());
        }
    }

    // Unpack into a temporary folder so an interrupted unpack does not look complete.
    let part = runtime_dir.join(format!("{dir_name}.part"));
    let _ = std::fs::remove_dir_all(&part);
    std::fs::create_dir_all(&part).map_err(|e| e.to_string())?;
    let file = std::fs::File::open(&archive).map_err(|e| e.to_string())?;
    tar::Archive::new(flate2::read::GzDecoder::new(file))
        .unpack(&part)
        .map_err(|e| e.to_string())?;
    let _ = std::fs::remove_file(&archive);
    let _ = std::fs::remove_dir_all(&root);
    std::fs::rename(&part, &root).map_err(|e| e.to_string())?;
    std::fs::write(root.join("ok"), url).map_err(|e| e.to_string())?;

    find_java(&root, 0).ok_or_else(|| "err.liberica_no_java".to_string())
}

// Java from settings: auto (Liberica, then Mojang), system, or a manually given path.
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

// Java and game folder. libraries, assets and versions stay shared.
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
    // Each loader + version pair gets its own game folder, so mods do not mix.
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
            // The label "OptiFine 1.12.2" may match folder "OptiFine 1.12.2" or "1.12.2".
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

// Instance folder: the same one install() picks for a loader + version pair.
fn instance_dir(loader: &str, version: &str) -> Result<std::path::PathBuf, String> {
    Ok(base::default_main_dir()
        .ok_or("err.no_game_dir")?
        .join("instances")
        .join(format!("{loader}-{version}")))
}

// options.txt keys for a preset and Minecraft version.
// None means "keep", an unknown preset, or an unrecognized version (snapshots etc.): nothing is written.
// In 1.7–1.8 the render distance is also in chunks; checked in the in-game menu (value 2 shows as "2 chunks").
fn graphics_values(version: &str, preset: &str) -> Option<Vec<(&'static str, &'static str)>> {
    let level: usize = match preset {
        "weak" => 0,
        "medium" => 1,
        "strong" => 2,
        _ => return None,
    };
    let particles = ["2", "1", "0"][level];
    let mc = mc_version_of(version)?;
    let mut parts = mc.split('.');
    let major: u32 = parts.next()?.parse().ok()?;
    if major >= 26 {
        return Some(vec![
            ("renderDistance", ["6", "10", "16"][level]),
            ("simulationDistance", ["5", "8", "12"][level]),
            ("graphicsPreset", ["\"fast\"", "\"fancy\"", "\"fancy\""][level]),
            ("particles", particles),
            ("maxFps", ["60", "120", "240"][level]),
        ]);
    }
    if major != 1 {
        return None;
    }
    let minor: u32 = parts.next()?.parse().ok()?;
    let fancy = ["false", "true", "true"][level];
    let mode = ["0", "1", "1"][level];
    let distance = ["6", "10", "16"][level];
    let fps = ["60", "120", "240"][level];
    Some(match minor {
        // 1.7–1.8: render distance in chunks, fancy graphics and particles.
        0..=8 => vec![
            ("renderDistance", distance),
            ("fancyGraphics", fancy),
            ("particles", particles),
        ],
        // 1.9–1.13: both graphics keys are written; the game ignores the one it does not use.
        9..=13 => vec![
            ("renderDistance", distance),
            ("fancyGraphics", fancy),
            ("graphicsMode", mode),
            ("particles", particles),
            ("maxFps", fps),
        ],
        // 1.14–1.17
        14..=17 => vec![
            ("renderDistance", distance),
            ("graphicsMode", mode),
            ("particles", particles),
            ("maxFps", fps),
        ],
        // 1.18–1.25
        _ => vec![
            ("renderDistance", distance),
            ("simulationDistance", ["5", "8", "12"][level]),
            ("graphicsMode", mode),
            ("particles", particles),
            ("maxFps", fps),
        ],
    })
}

// Changes only the graphics keys in the instance's options.txt; other lines are left alone.
fn apply_graphics(dir: &std::path::Path, preset: &str, version: &str) -> Result<(), String> {
    let Some(values) = graphics_values(version, preset) else {
        return Ok(());
    };
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let path = dir.join("options.txt");
    let old = std::fs::read_to_string(&path).unwrap_or_default();
    let mut lines: Vec<String> = old.lines().map(str::to_string).collect();
    for (key, value) in values {
        let prefix = format!("{key}:");
        match lines.iter_mut().find(|line| line.starts_with(&prefix)) {
            Some(line) => *line = format!("{prefix}{value}"),
            None => lines.push(format!("{prefix}{value}")),
        }
    }
    std::fs::write(&path, lines.join("\n") + "\n").map_err(|e| e.to_string())
}

// On macOS, downloads the natives jar listed in the version JSON when the natives folder lacks
// the needed .dylib files, then extracts them. Requires the system unzip tool (present on every Mac).
fn ensure_natives_osx(version: &str, natives: &std::path::Path) -> Result<(), String> {
    if !cfg!(target_os = "macos") {
        return Ok(());
    }
    let main = base::default_main_dir().ok_or("err.no_game_dir")?;
    let json_path = main.join("versions").join(version).join(format!("{version}.json"));
    let Ok(text) = std::fs::read_to_string(&json_path) else {
        return Ok(());
    };
    let profile: serde_json::Value = serde_json::from_str(&text).map_err(|e| e.to_string())?;
    let Some(libs) = profile["libraries"].as_array() else {
        return Ok(());
    };
    std::fs::create_dir_all(natives).map_err(|e| e.to_string())?;
    for lib in libs {
        let Some(classifier) = lib["natives"]["osx"].as_str() else {
            continue;
        };
        let info = &lib["downloads"]["classifiers"][classifier];
        let (Some(rel), Some(url)) = (info["path"].as_str(), info["url"].as_str()) else {
            continue;
        };
        let jar = main.join("libraries").join(rel);
        if !jar.exists() {
            if let Some(parent) = jar.parent() {
                std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            let response = ureq::get(url).call().map_err(|e| e.to_string())?;
            let mut file = std::fs::File::create(&jar).map_err(|e| e.to_string())?;
            std::io::copy(&mut response.into_reader(), &mut file).map_err(|e| e.to_string())?;
        }
        // LWJGL 2 and jinput ship macOS libraries as both .dylib and .jnilib.
        // unzip exit code 11 means the archive had no matching files; for such a jar that is not an error.
        let status = std::process::Command::new("unzip")
            .args(["-o", "-j"])
            .arg(&jar)
            .args(["*.dylib", "*.jnilib"])
            .arg("-d")
            .arg(natives)
            .status()
            .map_err(|e| e.to_string())?;
        if !status.success() && status.code() != Some(11) {
            return Err(format!("unzip failed for {rel}"));
        }
    }
    Ok(())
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
        let mc_version = version.clone();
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
        // User arguments come after -Xmx, so they can override it.
        game.jvm_args.extend(jvm_args.split_whitespace().map(str::to_string));
        if let Some(natives) = game.jvm_args.iter().find_map(|a| a.strip_prefix("-Djava.library.path=")) {
            ensure_natives_osx(&mc_version, std::path::Path::new(natives))?;
        }
        game.spawn().map_err(|e| e.to_string())?;
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}

// Opens a link in the browser or mail client. Only https and mailto links are passed on.
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("mailto:")) {
        return Err("err.bad_url".to_string());
    }
    let program = if cfg!(target_os = "macos") {
        "open"
    } else if cfg!(target_os = "windows") {
        "explorer"
    } else {
        "xdg-open"
    };
    std::process::Command::new(program)
        .arg(&url)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

// Writes the graphics preset once, when the user picks it. Launches do not touch options.txt again.
#[tauri::command]
fn apply_graphics_preset(loader: String, version: String, preset: String) -> Result<(), String> {
    let dir = instance_dir(&loader, &version)?;
    apply_graphics(&dir, &preset, &version)
}

// Instance mods folder: created if missing, then opened in the system file manager.
#[tauri::command]
fn open_mods_dir(loader: String, version: String) -> Result<(), String> {
    let mods = instance_dir(&loader, &version)?.join("mods");
    std::fs::create_dir_all(&mods).map_err(|e| e.to_string())?;
    let program = if cfg!(target_os = "macos") {
        "open"
    } else if cfg!(target_os = "windows") {
        "explorer"
    } else {
        "xdg-open"
    };
    std::process::Command::new(program)
        .arg(&mods)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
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
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![list_versions, play, cancel, open_game_dir, open_mods_dir, apply_graphics_preset, open_url])
        .run(tauri::generate_context!())
        .expect("не удалось запустить приложение");
}
