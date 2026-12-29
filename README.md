# Calypso

[Читать по-русски](README.ru.md)

A Minecraft launcher built with Tauri 2, Rust, React and TypeScript.

## Download

Get the latest build from the [Releases](https://github.com/aschentar/calypso-launcher/releases) page.

| Platform | File |
| --- | --- |
| Windows | `.exe` installer or `.msi` |
| macOS (Apple Silicon) | `.dmg` with `aarch64` in the name |
| macOS (Intel) | `.dmg` with `x64` in the name |
| Linux | AppImage, `.deb` or `.rpm` |

## Installation

### macOS

The app is not signed, so macOS blocks it on first launch. Open **System Settings → Privacy & Security** and click **Open Anyway**.

### Windows

SmartScreen may warn about an unknown publisher. Click **More info → Run anyway**.

### Linux

- **AppImage:** make it executable and run it:
  ```bash
  chmod +x Calypso*.AppImage
  ./Calypso*.AppImage
  ```
  It needs `webkit2gtk-4.1` installed on the system.
- **`.deb`** (Debian, Ubuntu, Mint): `sudo apt install ./calypso-launcher_*.deb`
- **`.rpm`** (Fedora, openSUSE): `sudo dnf install ./calypso-launcher-*.rpm`

Package installs pull in their dependencies automatically.

## Development

Requirements: Node.js 20+, Rust (stable), and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS.

```bash
npm ci
npm run tauri dev      # run in development mode
npm run tauri build    # build an installer for your platform
```

On Linux, the build needs `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `librsvg2-dev` and `libayatana-appindicator3-dev`.

## License

GPL-3.0-only. See [LICENSE](LICENSE).
