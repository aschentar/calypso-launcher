import { useEffect, useState } from "react";
import type { LangChoice } from "./i18n";

export type JavaMode = "auto" | "system" | "custom";
export type ThemeChoice = "dark" | "light";
export type GraphicsPreset = "keep" | "weak" | "medium" | "strong";
export type AfterLaunch = "minimize" | "stay" | "close";

export interface BuildSettings {
  memory: number;
  javaMode: JavaMode;
  javaPath: string;
  jvmArgs: string;
  graphics: GraphicsPreset;
}

export interface Settings {
  lang: LangChoice;
  theme: ThemeChoice;
  username: string;
  version: string;
  all: boolean;
  bgAnimation: boolean;
  builds: Record<string, Partial<BuildSettings>>;
  // Defaults for every version that has no settings of its own.
  defaults: Partial<BuildSettings>;
  showRecent: boolean;
  afterLaunch: AfterLaunch;
}

const KEY = "calypso.settings";
const EVENT = "calypso-settings";

const DEFAULTS: Settings = {
  lang: "auto",
  theme: "dark",
  username: "Player",
  version: "",
  all: false,
  bgAnimation: true,
  builds: {},
  defaults: {},
  showRecent: true,
  afterLaunch: "minimize",
};

export const DEFAULT_BUILD: BuildSettings = {
  memory: 2,
  javaMode: "auto",
  javaPath: "",
  jvmArgs: "",
  graphics: "keep",
};

export function readSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return { ...DEFAULTS, ...saved };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(patch: Partial<Settings>) {
  const next = { ...readSettings(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
}

export function buildOf(s: Settings, version: string): BuildSettings {
  return { ...DEFAULT_BUILD, ...s.defaults, ...s.builds[version] };
}

export function saveBuild(version: string, patch: Partial<BuildSettings>) {
  const s = readSettings();
  saveSettings({ builds: { ...s.builds, [version]: { ...buildOf(s, version), ...patch } } });
}

// Recent launches: the version string as shown in the list ("Fabric 1.21.1") and the user's name for it.
export interface RecentEntry {
  version: string;
  name: string;
}

const RECENT_KEY = "calypso.recent";
const RECENT_MAX = 5;

export function readRecent(): RecentEntry[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeRecent(list: RecentEntry[]) {
  localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
}

// A new launch moves to the top; an existing name is kept.
export function pushRecent(version: string) {
  const old = readRecent();
  const name = old.find((e) => e.version === version)?.name ?? "";
  writeRecent([{ version, name }, ...old.filter((e) => e.version !== version)].slice(0, RECENT_MAX));
}

export function renameRecent(version: string, name: string) {
  writeRecent(readRecent().map((e) => (e.version === version ? { ...e, name: name.trim() } : e)));
}

export function useRecent(): RecentEntry[] {
  const [list, setList] = useState<RecentEntry[]>(readRecent);

  useEffect(() => {
    const sync = () => setList(readRecent());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  return list;
}

// "Fabric 1.21.1" -> { loader: "fabric", version: "1.21.1" }, same split as in play().
export function splitVersion(v: string): { loader: string; version: string } {
  const i = v.indexOf(" ");
  return { loader: v.slice(0, i).toLowerCase(), version: v.slice(i + 1) };
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [settings, setSettings] = useState<Settings>(readSettings);

  useEffect(() => {
    const sync = () => setSettings(readSettings());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  return [settings, saveSettings];
}
