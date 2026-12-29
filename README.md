# Calypso

[Читать по-русски](README.ru.md)

<p align="center">
  <img src="docs/main-dark.png" width="48%" alt="Main screen, dark theme">
  <img src="docs/main-light.png" width="48%" alt="Main screen, light theme">
</p>
<p align="center">
  <img src="docs/settings.png" width="48%" alt="Settings">
  <img src="docs/version.png" width="48%" alt="Version settings">
</p>
<p align="center">
  <img src="docs/about.png" width="48%" alt="About">
</p>

[![Release](https://img.shields.io/github/v/release/aschentar/calypso-launcher)](https://github.com/aschentar/calypso-launcher/releases)
[![License: GPL-3.0-only](https://img.shields.io/github/license/aschentar/calypso-launcher)](LICENSE)

Calypso is a Minecraft launcher built with Tauri 2, Rust, React and TypeScript.

## Features

- Launch vanilla Minecraft of any version listed by Mojang, plus Fabric, Quilt, Forge and NeoForge.
- Memory (RAM) is set separately for each version.
- Java is downloaded automatically, taken from the system, or set to a custom path.
- Works offline for now: a Minecraft account is not required to launch.
- Automatic updates on Windows and for the Linux AppImage; macOS users get a link to the release page.
- Resizable window, download progress with a percentage, and a background animation that can be turned off.

## Download

Get the latest build from the [Releases](https://github.com/aschentar/calypso-launcher/releases) page.

| Platform | File |
| --- | --- |
| Windows | `.exe` installer or `.msi` |
| macOS (Apple Silicon) | `.dmg` with `aarch64` in the name |
| macOS (Intel) | `.dmg` with `x64` in the name |
| Linux | AppImage, `.deb` or `.rpm` |

## Requirements

- **Java:** by default Calypso downloads a suitable Liberica JDK automatically and falls back to Mojang's runtime if Liberica is unavailable. You don't need to install Java yourself. You can also choose a system Java or set a path manually in the version settings.
- **Minecraft versions:** any version listed in Mojang's version manifest.
- **Minecraft account:** not required. Only offline launch is available for now.

## Installation

### Windows

SmartScreen may warn about an unknown publisher. Click **More info → Run anyway**.

### macOS

The app is not signed, so macOS blocks it on first launch. Open **System Settings → Privacy & Security** and click **Open Anyway**.

### Linux

- **AppImage:** make it executable and run it:
  ```bash
  chmod +x Calypso*.AppImage
  ./Calypso*.AppImage
  ```
  It needs `webkit2gtk-4.1` installed on the system.
- **`.deb`** (Debian, Ubuntu, Mint): `sudo apt install ./calypso-launcher_*.deb`
- **`.rpm`** (Fedora, openSUSE): `sudo dnf install ./calypso-launcher-*.rpm`

Installing the `.deb` or `.rpm` package with apt or dnf pulls in most system dependencies. If the app fails to start because of a missing library, install `webkit2gtk-4.1` manually.

## Updates

Calypso checks for a newer version on startup and shows it above the **Play** button.

- **Windows:** **Update** downloads and installs the new version, then the launcher restarts.
- **Linux:** automatic updates work only for the AppImage. Versions installed from `.deb` or `.rpm` are updated through the package manager or by downloading the new file.
- **macOS:** **Download** opens the releases page. The app is not signed, so automatic updates do not work on macOS; install the new version by hand.

## Development

### Project layout

- `src/`: React and TypeScript frontend
- `src-tauri/`: Rust backend and Tauri configuration

### Requirements

Node.js 20+, Rust (stable), and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

### Build

```bash
npm ci
npm run tauri dev      # run in development mode
npm run tauri build    # build an installer for your platform
```

On Linux, the build needs `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `librsvg2-dev` and `libayatana-appindicator3-dev`. On macOS and Windows, the Tauri prerequisites are enough.

See [RELEASING.md](RELEASING.md) for how to publish a release.

### Contributing

- **Bug reports:** open an issue with your OS, the Calypso version, steps to reproduce, and logs if you have them.
- **Pull requests:** fork the repo, create a branch, and describe the change in the PR.
- **Commits:** write a short subject in English, in the imperative mood, for example `Fix language dropdown jitter on open`. English keeps the history readable for everyone.

## License

GPL-3.0-only. See [LICENSE](LICENSE).

Calypso is not affiliated with Mojang Studios or Microsoft. Minecraft is a trademark of Mojang Studios.
