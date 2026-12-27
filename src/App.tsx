import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AnimatePresence, motion } from "framer-motion";
import { makeT, resolveLang, translateError } from "./i18n";
import { buildOf, useSettings } from "./settingsStore";
import { css } from "./styles";
import { BuildPage, GeneralPage } from "./Pages";

type Page = "main" | "build" | "general";

// Screen depth: moving to a deeper screen slides left, going back slides right.
const DEPTH: Record<Page, number> = { main: 0, general: 1, build: 1 };

const spring = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;

const pageVariants = {
  enter: (d: number) => ({ x: d * 36, opacity: 0 }),
  center: { x: 0, opacity: 1, transition: spring },
  exit: (d: number) => ({ x: d * -36, opacity: 0, transition: { duration: 0.15 } }),
};

export default function App() {
  const [s, save] = useSettings();
  const t = makeT(resolveLang(s.lang));
  const [page, setPage] = useState<Page>("main");
  const [dir, setDir] = useState(1);
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  const build = buildOf(s, s.version);

  const go = (next: Page) => {
    setDir(DEPTH[next] >= DEPTH[page] ? 1 : -1);
    setPage(next);
  };

  // Window starts hidden in tauri.conf.json; show it once the app has mounted.
  useEffect(() => {
    getCurrentWindow().show().catch(console.error);
  }, []);

  useEffect(() => {
    document.documentElement.lang = resolveLang(s.lang);
  }, [s.lang]);

  // Pause background animation while the window is minimized or hidden.
  useEffect(() => {
    const sync = () => {
      document.documentElement.dataset.hidden = String(document.hidden);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const unlisten = listen<number>("progress", (e) => setProgress(e.payload));
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);

  // Reload the list when the snapshots option changes on the general page.
  useEffect(() => {
    invoke<string[]>("list_versions", { all: s.all })
      .then((list) => {
        setVersions(list);
        if (!list.includes(s.version)) {
          save({ version: list.find((v) => v.startsWith("Vanilla ")) ?? list[0] ?? "" });
        }
      })
      .catch((error) =>
        setStatus(t("status.list_failed", { error: translateError(String(error), t) })),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.all]);

  async function play() {
    setOpen(false);
    setBusy(true);
    setProgress(null);
    setStatus(t("status.checking"));
    const space = s.version.indexOf(" ");
    try {
      const launched = await invoke<boolean>("play", {
        username: s.username.trim(),
        version: s.version.slice(space + 1),
        memory: build.memory,
        loader: s.version.slice(0, space).toLowerCase(),
        javaMode: build.javaMode,
        javaPath: build.javaMode === "custom" ? build.javaPath.trim() : null,
        jvmArgs: build.jvmArgs.trim(),
      });
      setStatus(launched ? t("status.launched") : t("status.cancelled"));
      if (launched) {
        await getCurrentWindow().minimize().catch(() => {});
      }
    } catch (error) {
      setStatus(t("status.play_failed", { error: translateError(String(error), t) }));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  let content;
  if (page === "build") {
    content = <BuildPage onBack={() => go("main")} />;
  } else if (page === "general") {
    content = <GeneralPage onBack={() => go("main")} />;
  } else {
    content = (
      <>
        <h1>Calypso</h1>

        <label className="field">
          <span>{t("nick")}</span>
          <input
            type="text"
            value={s.username}
            maxLength={16}
            onChange={(e) => save({ username: e.target.value })}
          />
        </label>

        <div className="row">
          <div
            className="picker"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
            }}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          >
            <button type="button" className="field" aria-expanded={open} onClick={() => setOpen(!open)}>
              <span>{t("version")}</span>
              <b>{s.version || t("version.loading")}</b>
            </button>
            <AnimatePresence>
              {open && (
                <motion.ul
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: spring }}
                  exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.12 } }}
                  style={{ originY: 0 }}
                >
                  {versions.map((v) => (
                    <li key={v}>
                      <button
                        type="button"
                        className={v === s.version ? "selected" : ""}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          save({ version: v });
                          setOpen(false);
                        }}
                      >
                        {v}
                      </button>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
          <button
            className="more"
            aria-label={t("version.params")}
            title={t("version.params")}
            disabled={!s.version}
            onClick={() => go("build")}
          >
            ⋯
          </button>
        </div>

        <button
          className="play"
          onClick={play}
          disabled={
            busy ||
            !s.version ||
            !s.username.trim() ||
            (build.javaMode === "custom" && !build.javaPath.trim())
          }
        >
          {busy ? t("play.busy") : t("play")}
        </button>

        <button className="cancel" onClick={() => go("general")}>
          {t("btn.launcher")}
        </button>

        <AnimatePresence initial={false}>
          {busy && (
            <motion.div
              key="cancel-wrap"
              style={{ overflow: "hidden" }}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1, transition: spring }}
              exit={{ height: 0, opacity: 0, transition: { duration: 0.15 } }}
            >
              <button
                className="cancel"
                style={{ width: "100%" }}
                onClick={() => {
                  setStatus(t("cancelling"));
                  invoke("cancel");
                }}
              >
                {t("cancel")}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {progress !== null && (
            <motion.div
              key="progress-wrap"
              style={{ overflow: "hidden" }}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1, transition: spring }}
              exit={{ height: 0, opacity: 0, transition: { duration: 0.15 } }}
            >
              <label className="progress">
                {t("progress", { value: progress })}
                <progress value={progress} max={100} />
              </label>
            </motion.div>
          )}
        </AnimatePresence>

        <p role="status">{status}</p>
      </>
    );
  }

  return (
    <>
      <div className={`bg${s.bgAnimation ? "" : " still"}`} aria-hidden="true" />
      <div className={`pulse${busy ? " on" : ""}`} aria-hidden="true" />
      <motion.main className="card">
        <style>{css}</style>
        <AnimatePresence mode="popLayout" custom={dir} initial={false}>
          <motion.div
            key={page}
            custom={dir}
            variants={pageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            style={{ display: "grid", gap: 10 }}
          >
            {content}
          </motion.div>
        </AnimatePresence>
      </motion.main>
    </>
  );
}