import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

const css = `
:root {
  color-scheme: dark;
  font-family: -apple-system, "Segoe UI", sans-serif;
  color: #e8f4f3;
  background: radial-gradient(circle at 20% 0%, #12424a, #08141c 65%) fixed #08141c;
}
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; }
#root { width: 100%; display: grid; justify-items: center; }
::selection { background: #5fe0cf; color: #06201d; }
button, input { font: inherit; color: inherit; }
button { -webkit-appearance: none; appearance: none; cursor: pointer; box-shadow: none; }
:focus-visible { outline: 2px solid #5fe0cf; outline-offset: 2px; }

.card {
  width: 340px;
  display: grid;
  gap: 10px;
  padding: 28px;
  border: 1px solid #ffffff17;
  border-radius: 24px;
  background: #0f222b;
}
h1 { margin: 0 0 10px; text-align: center; font-size: 28px; }

.field {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 10px 16px;
  text-align: left;
  border: 2px solid transparent;
  border-radius: 14px;
  background: #19313b;
}
.field:focus-within { border-color: #5fe0cf; }
.field span { font-size: 13px; color: #8fadb0; }
.field input { border: 0; outline: 0; padding: 0; background: none; font-weight: 600; }

.picker { position: relative; }
.picker ul {
  position: absolute;
  z-index: 1;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  max-height: 180px;
  overflow-y: auto;
  margin: 0;
  padding: 6px;
  list-style: none;
  border-radius: 14px;
  background: #19313b;
  box-shadow: 0 12px 30px #0009;
}
.picker li button {
  width: 100%;
  padding: 8px 10px;
  text-align: left;
  border: 0;
  border-radius: 8px;
  background: none;
}
.picker li button:hover { background: #ffffff12; }
.picker li button.selected { color: #5fe0cf; font-weight: 600; }

.check { display: flex; gap: 8px; align-items: center; font-size: 14px; }
.check input { accent-color: #5fe0cf; }
.play {
  margin-top: 8px;
  padding: 18px;
  border: 0;
  border-radius: 16px;
  background: #5fe0cf;
  color: #06201d;
  font-size: 18px;
  font-weight: 700;
}
.play:disabled { opacity: 0.55; cursor: default; }

input[type=range] { accent-color: #5fe0cf; }
select { font: inherit; color: inherit; padding: 6px 8px; border: 0; border-radius: 10px; background: #19313b; }
.progress { font-size: 13px; color: #8fadb0; }
progress { width: 100%; accent-color: #5fe0cf; }
p { margin: 0; min-height: 1.4em; font-size: 14px; text-align: center; overflow-wrap: anywhere; }
.cancel { padding: 10px; border: 1px solid #ffffff2e; border-radius: 12px; background: none; }
`;

export default function App() {
  const [username, setUsername] = useState(() => localStorage.getItem("username") ?? "Player");
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [all, setAll] = useState(() => localStorage.getItem("all") === "true");
  const [memory, setMemory] = useState(() => Number(localStorage.getItem("memory")) || 2);
  const [version, setVersion] = useState("");
  const [versions, setVersions] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [javaMode, setJavaMode] = useState(() => localStorage.getItem("javaMode") ?? "auto");
  const [javaPath, setJavaPath] = useState(() => localStorage.getItem("javaPath") ?? "");

  useEffect(() => {
    const unlisten = listen<number>("progress", (e) => setProgress(e.payload));
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);

  function loadVersions() {
    invoke<string[]>("list_versions", { all })
      .then((list) => {
        setVersions(list);
        setVersion((current) => {
          const wanted = current || localStorage.getItem("version") || "";
          return list.includes(wanted)
            ? wanted
            : list.find((v) => v.startsWith("Vanilla ")) ?? "";
        });
      })
      .catch((error) => setStatus(`Не удалось получить список версий: ${error}`));
  }

  useEffect(loadVersions, [all]);

  async function play() {
    localStorage.setItem("username", username.trim());
    localStorage.setItem("version", version);
    setOpen(false);
    setBusy(true);
    setProgress(null);
    setStatus("Проверяю файлы...");
    try {
      const launched = await invoke<boolean>("play", {
        username: username.trim(),
        version: version.slice(version.indexOf(" ") + 1),
        memory,
        loader: version.slice(0, version.indexOf(" ")).toLowerCase(),
        javaMode,
        javaPath: javaMode === "custom" ? javaPath.trim() : null,
      });
      setStatus(launched ? "Игра запущена." : "Запуск отменён.");
    } catch (error) {
      setStatus(`Не получилось запустить: ${error}`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <main className="card">
      <style>{css}</style>
      <h1>Calypso</h1>

      <label className="field">
        <span>Ник</span>
        <input value={username} maxLength={16} onChange={(e) => setUsername(e.target.value)} />
      </label>

      <div
        className="picker"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      >
        <button type="button" className="field" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>Версия</span>
          <b>{version || "Загрузка списка..."}</b>
        </button>
        {open && (
          <ul>
            {versions.map((v) => (
              <li key={v}>
                <button
                  type="button"
                  className={v === version ? "selected" : ""}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setVersion(v);
                    setOpen(false);
                  }}
                >
                  {v}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button className="play" onClick={play} disabled={busy || !version || !username.trim() || (javaMode === "custom" && !javaPath.trim())}>
        {busy ? "Запускаю..." : "Играть"}
      </button>

      <button className="cancel" aria-expanded={settings} onClick={() => setSettings(!settings)}>
        Настройки
      </button>

      {settings && (
        <>
          <label className="field">
            <span>Память: {memory} ГБ</span>
            <input
              type="range"
              min={1}
              max={8}
              value={memory}
              onChange={(e) => {
                setMemory(Number(e.target.value));
                localStorage.setItem("memory", e.target.value);
              }}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => {
                setAll(e.target.checked);
                localStorage.setItem("all", String(e.target.checked));
              }}
            />
            Снапшоты, бета и альфа
          </label>
          <label className="field">
            <span>Java</span>
            <select
              value={javaMode}
              onChange={(e) => {
                setJavaMode(e.target.value);
                localStorage.setItem("javaMode", e.target.value);
              }}
            >
              <option value="auto">Рекомендуемая (авто)</option>
              <option value="system">Системная</option>
              <option value="custom">Пользовательская</option>
            </select>
          </label>
          {javaMode === "custom" && (
            <label className="field">
              <span>Путь к java</span>
              <input
                value={javaPath}
                placeholder="/Library/Java/.../bin/java"
                onChange={(e) => {
                  setJavaPath(e.target.value);
                  localStorage.setItem("javaPath", e.target.value);
                }}
              />
            </label>
          )}
          <button className="cancel" onClick={loadVersions}>
            Обновить список версий
          </button>
          <button
            className="cancel"
            onClick={() => invoke("open_game_dir").catch((error) => setStatus(String(error)))}
          >
            Открыть папку игры
          </button>
        </>
      )}

      {busy && (
        <button
          className="cancel"
          onClick={() => {
            setStatus("Отменяю...");
            invoke("cancel");
          }}
        >
          Отменить
        </button>
      )}

      {progress !== null && (
        <label className="progress">
          Загрузка: {progress}%
          <progress value={progress} max={100} />
        </label>
      )}
      <p role="status">{status}</p>
    </main>
  );
}
