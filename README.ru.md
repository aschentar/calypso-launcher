# Calypso

[Read in English](README.md)

Лаунчер Minecraft на Tauri 2, Rust, React и TypeScript.

## Скачать

Последнюю сборку можно взять на странице [Releases](https://github.com/aschentar/calypso-launcher/releases).

| Платформа | Файл |
| --- | --- |
| Windows | `.exe` (установщик) или `.msi` |
| macOS (Apple Silicon) | `.dmg` с `aarch64` в названии |
| macOS (Intel) | `.dmg` с `x64` в названии |
| Linux | AppImage, `.deb` или `.rpm` |

## Установка

### macOS

Сборка не подписана, поэтому macOS блокирует её при первом запуске. Открой **Системные настройки → Конфиденциальность и безопасность** и нажми **Всё равно открыть**.

### Windows

SmartScreen может предупредить о неизвестном издателе. Нажми **Подробнее → Всё равно выполнить**.

### Linux

- **AppImage:** сделай файл исполняемым и запусти:
  ```bash
  chmod +x Calypso*.AppImage
  ./Calypso*.AppImage
  ```
  Нужен `webkit2gtk-4.1` в системе.
- **`.deb`** (Debian, Ubuntu, Mint): `sudo apt install ./calypso-launcher_*.deb`
- **`.rpm`** (Fedora, openSUSE): `sudo dnf install ./calypso-launcher-*.rpm`

Установка пакетов сама подтягивает зависимости.

## Разработка

Нужны: Node.js 20+, Rust (stable) и [требования Tauri](https://v2.tauri.app/start/prerequisites/) для твоей системы.

```bash
npm ci
npm run tauri dev      # запуск в режиме разработки
npm run tauri build    # сборка установщика для твоей платформы
```

На Linux для сборки нужны `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `librsvg2-dev` и `libayatana-appindicator3-dev`.

## Лицензия

GPL-3.0-only. См. [LICENSE](LICENSE).
