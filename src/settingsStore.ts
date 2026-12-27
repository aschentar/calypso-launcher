import { useEffect, useState } from "react";
import type { LangChoice } from "./i18n";

export type JavaMode = "auto" | "system" | "custom";

export interface BuildSettings {
  memory: number;
  javaMode: JavaMode;
  javaPath: string;
  jvmArgs: string;
}

export interface Settings {
  lang: LangChoice;
  username: string;
  version: string;
  all: boolean;
  bgAnimation: boolean;
  builds: Record<string, Partial<BuildSettings>>;
}

const KEY = "calypso.settings";
const EVENT = "calypso-settings";

const DEFAULTS: Settings = {
  lang: "auto",
  username: "Player",
  version: "",
  all: false,
  bgAnimation: true,
  builds: {},
};

export const DEFAULT_BUILD: BuildSettings = {
  memory: 2,
  javaMode: "auto",
  javaPath: "",
  jvmArgs: "",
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
  return { ...DEFAULT_BUILD, ...s.builds[version] };
}

export function saveBuild(version: string, patch: Partial<BuildSettings>) {
  const s = readSettings();
  saveSettings({ builds: { ...s.builds, [version]: { ...buildOf(s, version), ...patch } } });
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
