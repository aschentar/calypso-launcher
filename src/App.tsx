import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { AnimatePresence, motion } from "framer-motion";
import { makeT, resolveLang, translateError } from "./i18n";
import { buildOf, pushRecent, renameRecent, saveBuild, splitVersion, useRecent, useSettings } from "./settingsStore";
import { css } from "./styles";
import { pageVariants, spring } from "./motionPresets";
import { BuildPage, GeneralPage } from "./Pages";
import { relaunch } from "@tauri-apps/plugin-process";
import type { Update } from "@tauri-apps/plugin-updater";
import { RELEASES_URL, findUpdate, isMac } from "./updates";

type Page = "main" | "build" | "general";

// Screen depth: moving to a deeper screen slides left, going back slides right.
const DEPTH: Record<Page, number> = { main: 0, general: 1, build: 1 };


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
  const [update, setUpdate] = useState<Update | null>(null);
  const [updateHidden, setUpdateHidden] = useState(false);
  const recent = useRecent();
  // Version whose rename field is open; null when none is.
  const [editing, setEditing] = useState<string | null>(null);
  // Recent list is open by default; its state is kept between launches.
  const [recentOpen, setRecentOpen] = useState(() => localStorage.getItem("calypso.recentOpen") !== "0");

  useEffect(() => {
    localStorage.setItem("calypso.recentOpen", recentOpen ? "1" : "0");
  }, [recentOpen]);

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

  useEffect(() => {
    document.documentElement.dataset.theme = s.theme;
  }, [s.theme]);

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

  // Looks for a newer build once, when the launcher opens. Nothing is installed without a click.
  useEffect(() => {
    findUpdate().then(setUpdate);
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

  async function installUpdate() {
    if (!update) return;
    setBusy(true);
    setStatus(t("update.downloading"));
    try {
      await update.downloadAndInstall();
      await relaunch();
    } catch (error) {
      setStatus(t("update.failed", { error: String(error) }));
    } finally {
      setBusy(false);
    }
  }

  async function play() {
    setOpen(false);
    setBusy(true);
    setProgress(null);
    setStatus(t("status.checking"));
    const space = s.version.indexOf(" ");
    try {
      // A version with no preset of its own takes the default once: write it, then keep it as its own.
      if (!s.builds[s.version]?.graphics && build.graphics !== "keep") {
        const { loader, version } = splitVersion(s.version);
        await invoke("apply_graphics_preset", { loader, version, preset: build.graphics }).catch(() => {});
        saveBuild(s.version, { graphics: build.graphics });
      }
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
        pushRecent(s.version);
        if (s.afterLaunch === "close") {
          await getCurrentWindow().close().catch(() => {});
        } else if (s.afterLaunch === "minimize") {
          await getCurrentWindow().minimize().catch(() => {});
        }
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
                  className="menu"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0, transition: spring }}
                  exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                  style={{ willChange: "transform, opacity" }}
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
            ⚙
          </button>
        </div>

        {update && !updateHidden && (
          <div className="update">
            <span>{t("update.available", { value: update.version })}</span>
            <div className="update-actions">
              {isMac ? (
                <button onClick={() => invoke("open_url", { url: RELEASES_URL }).catch(() => {})}>
                  {t("update.download")}
                </button>
              ) : (
                <button onClick={installUpdate} disabled={busy}>
                  {t("update.install")}
                </button>
              )}
              <button className="cancel" onClick={() => setUpdateHidden(true)}>
                {t("update.later")}
              </button>
            </div>
          </div>
        )}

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
      <div className="stage">
      <AnimatePresence initial={false}>
      {page === "main" && s.showRecent && recent.length > 0 && (
        <motion.aside
          key="recent"
          className="recent"
          aria-label={t("recent.title")}
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0, transition: spring }}
          exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
        >
          <button
            type="button"
            className="recent-head"
            aria-expanded={recentOpen}
            onClick={() => setRecentOpen(!recentOpen)}
          >
            <h2>{t("recent.title")}</h2>
            <span aria-hidden="true">{recentOpen ? "▾" : "▸"}</span>
          </button>
          <AnimatePresence initial={false}>
          {recentOpen && (
          <motion.ul
            key="recent-list"
            style={{ overflow: "hidden" }}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1, transition: spring }}
            exit={{ height: 0, opacity: 0, transition: { duration: 0.15 } }}
          >
            {recent.map((e) => (
              <li key={e.version} className={e.version === s.version ? "selected" : ""}>
                {editing === e.version ? (
                  <input
                    autoFocus
                    defaultValue={e.name}
                    maxLength={32}
                    placeholder={e.version}
                    onBlur={(ev) => {
                      renameRecent(e.version, ev.currentTarget.value);
                      setEditing(null);
                    }}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter") ev.currentTarget.blur();
                      // Escape restores the old name; the save happens in onBlur.
                      if (ev.key === "Escape") {
                        ev.currentTarget.value = e.name;
                        ev.currentTarget.blur();
                      }
                    }}
                  />
                ) : (
                  <>
                    <button type="button" className="recent-pick" onClick={() => save({ version: e.version })}>
                      <b>{e.name || e.version}</b>
                      {e.name && <small>{e.version}</small>}
                    </button>
                    <button
                      type="button"
                      className="recent-edit"
                      aria-label={t("recent.rename")}
                      title={t("recent.rename")}
                      onClick={() => setEditing(e.version)}
                    >
                      ✎
                    </button>
                  </>
                )}
              </li>
            ))}
          </motion.ul>
          )}
          </AnimatePresence>
        </motion.aside>
      )}
      </AnimatePresence>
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
      </div>
    </>
  );
}