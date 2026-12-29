import { check, type Update } from "@tauri-apps/plugin-updater";

// The updater cannot install unsigned Mac apps, so Mac users get a link to the release page instead.
export const RELEASES_URL = "https://github.com/aschentar/calypso-launcher/releases";
export const isMac = navigator.userAgent.includes("Macintosh");

// Asks for a newer build. Offline or no release yet means no banner, and no error.
export async function findUpdate(): Promise<Update | null> {
  try {
    return await check();
  } catch {
    return null;
  }
}
