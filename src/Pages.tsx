import { invoke } from "@tauri-apps/api/core";
import { makeT, resolveLang, type LangChoice } from "./i18n";
import {
  buildOf,
  saveBuild,
  saveSettings,
  useSettings,
  type JavaMode,
} from "./settingsStore";
import { Select } from "./Select";

export function BuildPage({ onBack }: { onBack: () => void }) {
  const [s] = useSettings();
  const t = makeT(resolveLang(s.lang));
  const b = buildOf(s, s.version);

  return (
    <>
      <div className="head">
        <button className="back" aria-label={t("back")} onClick={onBack}>←</button>
        <h2>{s.version}</h2>
      </div>
      <p className="sub">{t("version.params")}</p>

      <label className="field">
        <span>{t("memory", { value: b.memory })}</span>
        <input
          type="range"
          min={1}
          max={32}
          value={Math.min(b.memory, 32)}
          onChange={(e) => saveBuild(s.version, { memory: Number(e.target.value) })}
        />
        <input
          type="number"
          min={1}
          value={b.memory}
          onChange={(e) =>
            saveBuild(s.version, { memory: Math.max(1, Math.floor(Number(e.target.value) || 1)) })
          }
        />
      </label>

      <label className="field">
        <span>{t("jvm.args")}</span>
        <input
          type="text"
          value={b.jvmArgs}
          placeholder="-XX:+UseG1GC"
          onChange={(e) => saveBuild(s.version, { jvmArgs: e.target.value })}
        />
      </label>

      <Select<JavaMode>
        label={t("java")}
        value={b.javaMode}
        options={[
          { value: "auto", label: t("java.auto") },
          { value: "system", label: t("java.system") },
          { value: "custom", label: t("java.custom") },
        ]}
        onChange={(v) => saveBuild(s.version, { javaMode: v })}
      />

      {b.javaMode === "custom" && (
        <label className="field">
          <span>{t("java.path")}</span>
          <input
            type="text"
            value={b.javaPath}
            placeholder="/Library/Java/.../bin/java"
            onChange={(e) => saveBuild(s.version, { javaPath: e.target.value })}
          />
        </label>
      )}

      <button className="play" onClick={onBack}>
        {t("close")}
      </button>
    </>
  );
}

export function GeneralPage({ onBack }: { onBack: () => void }) {
  const [s] = useSettings();
  const t = makeT(resolveLang(s.lang));

  return (
    <>
      <div className="head">
        <button className="back" aria-label={t("back")} onClick={onBack}>←</button>
        <h2>{t("page.launcher")}</h2>
      </div>

      <Select<LangChoice>
        label={t("lang")}
        value={s.lang}
        options={[
          { value: "auto", label: t("lang.auto") },
          { value: "ru", label: "Русский" },
          { value: "en", label: "English" },
        ]}
        onChange={(v) => saveSettings({ lang: v })}
      />

      <label className="check">
        <input type="checkbox" checked={s.all} onChange={(e) => saveSettings({ all: e.target.checked })} />
        {t("snapshots")}
      </label>

      <label className="check">
        <input
          type="checkbox"
          checked={s.bgAnimation}
          onChange={(e) => saveSettings({ bgAnimation: e.target.checked })}
        />
        {t("bg.animation")}
      </label>

      <button className="cancel" onClick={() => invoke("open_game_dir").catch(() => {})}>
        {t("open.folder")}
      </button>

      <button className="play" onClick={onBack}>
        {t("close")}
      </button>
    </>
  );
}
