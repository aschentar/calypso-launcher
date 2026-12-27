import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { makeT, resolveLang, type LangChoice } from "./i18n";
import { useSettings, type JavaMode } from "./settingsStore";
import { css } from "./styles";
import { useState } from "react";

type Section = "ui" | "game" | "java";

export default function SettingsWindow() {
  const [s, save] = useSettings();
  const t = makeT(resolveLang(s.lang));
  const [section, setSection] = useState<Section>("ui");

  const items: { id: Section; label: string }[] = [
    { id: "ui", label: t("group.ui") },
    { id: "game", label: t("group.game") },
    { id: "java", label: t("java") },
  ];

  return (
    <main className="settings">
      <style>{css}</style>

      <nav className="nav" aria-label={t("settings")}>
        {items.map((item) => (
          <button
            key={item.id}
            className={`nav-item${section === item.id ? " active" : ""}`}
            aria-current={section === item.id ? "page" : undefined}
            onClick={() => setSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <section className="pane">
        {section === "ui" && (
          <>
            <h2>{t("group.ui")}</h2>
            <label className="field">
              <span>{t("lang")}</span>
              <select value={s.lang} onChange={(e) => save({ lang: e.target.value as LangChoice })}>
                <option value="auto">{t("lang.auto")}</option>
                <option value="ru">Русский</option>
                <option value="en">English</option>
              </select>
            </label>
            <label className="check">
              <input type="checkbox" checked={s.all} onChange={(e) => save({ all: e.target.checked })} />
              {t("snapshots")}
            </label>
            <button className="cancel" onClick={() => invoke("open_game_dir").catch(() => {})}>
              {t("open.folder")}
            </button>
          </>
        )}

        {section === "game" && (
          <>
            <h2>{t("group.game")}</h2>
            <label className="field">
              <span>{t("memory", { value: s.memory })}</span>
              <input
                type="range"
                min={1}
                max={32}
                value={Math.min(s.memory, 32)}
                onChange={(e) => save({ memory: Number(e.target.value) })}
              />
              <input
                type="number"
                min={1}
                value={s.memory}
                onChange={(e) => save({ memory: Math.max(1, Math.floor(Number(e.target.value) || 1)) })}
              />
            </label>
            <label className="field">
              <span>{t("jvm.args")}</span>
              <input
                type="text"
                value={s.jvmArgs}
                placeholder="-XX:+UseG1GC"
                onChange={(e) => save({ jvmArgs: e.target.value })}
              />
            </label>
          </>
        )}

        {section === "java" && (
          <>
            <h2>{t("java")}</h2>
            <label className="field">
              <span>{t("java")}</span>
              <select value={s.javaMode} onChange={(e) => save({ javaMode: e.target.value as JavaMode })}>
                <option value="auto">{t("java.auto")}</option>
                <option value="system">{t("java.system")}</option>
                <option value="custom">{t("java.custom")}</option>
              </select>
            </label>
            {s.javaMode === "custom" && (
              <label className="field">
                <span>{t("java.path")}</span>
                <input
                  type="text"
                  value={s.javaPath}
                  placeholder="/Library/Java/.../bin/java"
                  onChange={(e) => save({ javaPath: e.target.value })}
                />
              </label>
            )}
          </>
        )}

        <div className="footer">
          <button className="play" onClick={() => getCurrentWindow().close()}>
            {t("close")}
          </button>
        </div>
      </section>
    </main>
  );
}
