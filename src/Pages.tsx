import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { AnimatePresence, motion } from "framer-motion";
import { pageVariants } from "./motionPresets";
import { makeT, resolveLang, type LangChoice } from "./i18n";
import {
  buildOf,
  saveBuild,
  saveSettings,
  splitVersion,
  useSettings,
  type AfterLaunch,
  type BuildSettings,
  type GraphicsPreset,
  type JavaMode,
  type ThemeChoice,
} from "./settingsStore";
import { Select } from "./Select";
import { CONTACTS } from "./contacts";

type Preset = "weak" | "medium" | "strong";

const PRESET_MEMORY: Record<Preset, number> = { weak: 2, medium: 4, strong: 6 };

type Section = "game" | "launch" | "ui" | "account" | "advanced" | "about";
const SECTIONS: Section[] = ["game", "launch", "ui", "account", "advanced", "about"];

// A dangerous action: the first tap asks, the second runs it. Cancel is the default; Escape also cancels.
function ConfirmAction({
  label,
  question,
  cancelLabel,
  yesLabel,
  onConfirm,
}: {
  label: string;
  question: string;
  cancelLabel: string;
  yesLabel: string;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button className="danger" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div
      className="confirm"
      role="alertdialog"
      aria-label={question}
      onKeyDown={(e) => e.key === "Escape" && setAsking(false)}
    >
      <p className="info">{question}</p>
      <div className="confirm-actions">
        <button autoFocus className="cancel" onClick={() => setAsking(false)}>
          {cancelLabel}
        </button>
        <button className="danger" onClick={onConfirm}>
          {yesLabel}
        </button>
      </div>
    </div>
  );
}

export function BuildPage({ onBack }: { onBack: () => void }) {
  const [s] = useSettings();
  const t = makeT(resolveLang(s.lang));
  const b = buildOf(s, s.version);

  // Tapping the active preset again returns to "keep": game options are left alone.
  function applyPreset(p: Preset) {
    if (b.graphics === p) {
      saveBuild(s.version, { graphics: "keep" });
      return;
    }
    saveBuild(s.version, { graphics: p, memory: PRESET_MEMORY[p] });
    const { loader, version } = splitVersion(s.version);
    invoke("apply_graphics_preset", { loader, version, preset: p }).catch(() => {});
  }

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

      <div className="presets" role="group" aria-label={t("preset.title")}>
        {(["weak", "medium", "strong"] as const).map((p) => (
          <button
            key={p}
            className={`chip${b.graphics === p ? " on" : ""}`}
            aria-pressed={b.graphics === p}
            onClick={() => applyPreset(p)}
          >
            {t(`preset.${p}`)}
          </button>
        ))}
      </div>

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

      <button
        className="cancel"
        disabled={!s.version}
        onClick={() => {
          const { loader, version } = splitVersion(s.version);
          invoke("open_mods_dir", { loader, version }).catch(() => {});
        }}
      >
        {t("mods.folder")}
      </button>

      <ConfirmAction
        label={t("reset.version")}
        question={t("reset.version.ask")}
        cancelLabel={t("cancel")}
        yesLabel={t("reset.yes")}
        onConfirm={() => {
          const rest = { ...s.builds };
          delete rest[s.version];
          saveSettings({ builds: rest });
        }}
      />

      <button className="play" onClick={onBack}>
        {t("close")}
      </button>
    </>
  );
}

// Launcher settings home: the category list.
export function GeneralPage({ onBack }: { onBack: () => void }) {
  const [s] = useSettings();
  const t = makeT(resolveLang(s.lang));
  const [section, setSection] = useState<Section | null>(null);
  // Slide direction: 1 deeper (slides left), -1 back (slides right).
  const [dir, setDir] = useState(1);

  const openSection = (id: Section) => {
    setDir(1);
    setSection(id);
  };
  const closeSection = () => {
    setDir(-1);
    setSection(null);
  };

  return (
    <AnimatePresence mode="popLayout" custom={dir} initial={false}>
      <motion.div
        key={section ?? "list"}
        custom={dir}
        variants={pageVariants}
        initial="enter"
        animate="center"
        exit="exit"
        style={{ display: "grid", gap: 10 }}
      >
        {section ? (
          <SectionPage section={section} onBack={closeSection} />
        ) : (
          <>
            <div className="head">
              <button className="back" aria-label={t("back")} onClick={onBack}>←</button>
              <h2>{t("page.launcher")}</h2>
            </div>

            <div className="cats">
              {SECTIONS.map((id) => (
                <button key={id} className="cat" onClick={() => openSection(id)}>
                  <span>{t(`cat.${id}`)}</span>
                  <span aria-hidden="true">›</span>
                </button>
              ))}
            </div>

            <button className="play" onClick={onBack}>
              {t("close")}
            </button>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

function SectionPage({ section, onBack }: { section: Section; onBack: () => void }) {
  const [s, save] = useSettings();
  const t = makeT(resolveLang(s.lang));
  // Reset takes two taps: the first arms it, the second runs it.
  // Effective defaults for versions without their own settings.
  const eff = buildOf(s, "");
  // The version comes from the build config, so About always matches the release.
  const [appVersion, setAppVersion] = useState("");
  useEffect(() => {
    getVersion().then(setAppVersion).catch(() => {});
  }, []);

  // Updates some default values and keeps the rest.
  const setDefault = (patch: Partial<BuildSettings>) => save({ defaults: { ...s.defaults, ...patch } });

  const javaOptions = [
    { value: "auto" as const, label: t("java.auto") },
    { value: "system" as const, label: t("java.system") },
    { value: "custom" as const, label: t("java.custom") },
  ];

  let body;
  switch (section) {
    case "game":
      body = (
        <>
          <label className="check">
            <input type="checkbox" checked={s.all} onChange={(e) => save({ all: e.target.checked })} />
            {t("snapshots")}
          </label>
          <button className="cancel" onClick={() => invoke("open_game_dir").catch(() => {})}>
            {t("open.folder")}
          </button>
          <button
            className="cancel"
            disabled={!s.version}
            onClick={() => {
              const { loader, version } = splitVersion(s.version);
              invoke("open_mods_dir", { loader, version }).catch(() => {});
            }}
          >
            {t("mods.folder")}
          </button>

          <p className="sub">{t("launch.defaults_hint")}</p>
          <Select<GraphicsPreset>
            label={t("default.graphics")}
            value={eff.graphics}
            options={[
              { value: "keep", label: t("preset.keep") },
              { value: "weak", label: t("preset.weak") },
              { value: "medium", label: t("preset.medium") },
              { value: "strong", label: t("preset.strong") },
            ]}
            onChange={(v) => setDefault({ graphics: v })}
          />
        </>
      );
      break;

    case "launch":
      body = (
        <>
          <p className="sub">{t("launch.defaults_hint")}</p>

          <label className="field">
            <span>{t("memory", { value: eff.memory })}</span>
            <input
              type="range"
              min={1}
              max={32}
              value={Math.min(eff.memory, 32)}
              onChange={(e) => setDefault({ memory: Number(e.target.value) })}
            />
            <input
              type="number"
              min={1}
              value={eff.memory}
              onChange={(e) => setDefault({ memory: Math.max(1, Math.floor(Number(e.target.value) || 1)) })}
            />
          </label>

          <Select<AfterLaunch>
            label={t("afterlaunch.title")}
            value={s.afterLaunch}
            options={[
              { value: "minimize", label: t("afterlaunch.minimize") },
              { value: "stay", label: t("afterlaunch.stay") },
              { value: "close", label: t("afterlaunch.close") },
            ]}
            onChange={(v) => save({ afterLaunch: v })}
          />
        </>
      );
      break;

    case "ui":
      body = (
        <>
          <Select<LangChoice>
            label={t("lang")}
            value={s.lang}
            options={[
              { value: "auto", label: t("lang.auto") },
              { value: "ru", label: "Русский" },
              { value: "en", label: "English" },
            ]}
            onChange={(v) => save({ lang: v })}
          />

          <Select<ThemeChoice>
            label={t("theme")}
            value={s.theme}
            options={[
              { value: "dark", label: t("theme.dark") },
              { value: "light", label: t("theme.light") },
            ]}
            onChange={(v) => save({ theme: v })}
          />

          <label className="check">
            <input
              type="checkbox"
              checked={s.bgAnimation}
              onChange={(e) => save({ bgAnimation: e.target.checked })}
            />
            {t("bg.animation")}
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={s.showRecent}
              onChange={(e) => save({ showRecent: e.target.checked })}
            />
            {t("show.recent")}
          </label>
        </>
      );
      break;

    case "account":
      body = (
        <label className="field">
          <span>{t("nick")}</span>
          <input
            type="text"
            value={s.username}
            maxLength={16}
            onChange={(e) => save({ username: e.target.value })}
          />
        </label>
      );
      break;

    case "advanced":
      body = (
        <>
          <p className="sub">{t("advanced.hint")}</p>

          <Select<JavaMode>
            label={t("java")}
            value={eff.javaMode}
            options={javaOptions}
            onChange={(v) => setDefault({ javaMode: v })}
          />

          {eff.javaMode === "custom" && (
            <label className="field">
              <span>{t("java.path")}</span>
              <input
                type="text"
                value={eff.javaPath}
                placeholder="/Library/Java/.../bin/java"
                onChange={(e) => setDefault({ javaPath: e.target.value })}
              />
            </label>
          )}

          <label className="field">
            <span>{t("jvm.args")}</span>
            <input
              type="text"
              value={eff.jvmArgs}
              placeholder="-XX:+UseG1GC"
              onChange={(e) => setDefault({ jvmArgs: e.target.value })}
            />
          </label>

          <p className="sub">{t("reset.where")}</p>
        </>
      );
      break;

    case "about":
      body = (
        <div className="about">
          <div className="about-name">Calypso</div>
          <p className="info">{t("about.version", { value: appVersion })}</p>
          <p className="info">{t("about.license")}</p>
          <p className="info">{t("about.trademark")}</p>

          {CONTACTS.some((c) => c.url) && (
            <>
              <p className="info">{t("contacts.title")}</p>
              <div className="links">
                {CONTACTS.filter((c) => c.url).map((c) => (
                  <button
                    key={c.id}
                    className="icon"
                    title={t(`contact.${c.id}`)}
                    aria-label={t(`contact.${c.id}`)}
                    onClick={() => invoke("open_url", { url: c.url }).catch(() => {})}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={c.icon} />
                    </svg>
                  </button>
                ))}
              </div>
            </>
          )}

          <hr className="divider" />
          <p className="info">{t("reset.hint")}</p>
          <ConfirmAction
            label={t("reset.all")}
            question={t("reset.all.ask")}
            cancelLabel={t("cancel")}
            yesLabel={t("reset.yes")}
            onConfirm={() => {
              localStorage.removeItem("calypso.settings");
              localStorage.removeItem("calypso.recent");
              localStorage.removeItem("calypso.recentOpen");
              window.location.reload();
            }}
          />
        </div>
      );
      break;
  }

  return (
    <>
      <div className="head">
        <button className="back" aria-label={t("back")} onClick={onBack}>←</button>
        <h2>{t(`cat.${section}`)}</h2>
      </div>
      {body}
    </>
  );
}
