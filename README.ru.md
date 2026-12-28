# Calypso

[Read in English](README.md)

<!-- Добавь docs/screenshot.png, потом раскомментируй:
![Скриншот Calypso](docs/screenshot.png)
-->

[![Release](https://img.shields.io/github/v/release/aschentar/calypso-launcher)](https://github.com/aschentar/calypso-launcher/releases)
[![License: GPL-3.0-only](https://img.shields.io/github/license/aschentar/calypso-launcher)](LICENSE)

Calypso — лаунчер Minecraft на Tauri 2, Rust, React и TypeScript.

## Возможности

- Запуск ванильного Minecraft любой версии, а также Fabric, Quilt, Forge и NeoForge.
- Объём ОЗУ настраивается отдельно для каждой версии.
- Java: скачивается автоматически, можно использовать системную или указать путь вручную.
- Пока работает офлайн: для запуска не нужен аккаунт Minecraft.
- Окно меняет размер, прогресс загрузки показан в процентах, фоновую анимацию можно отключить.

## Скачать

Последнюю сборку можно взять на странице [Releases](https://github.com/aschentar/calypso-launcher/releases).

| Платформа | Файл |
| --- | --- |
| Windows | `.exe` (установщик) или `.msi` |
| macOS (Apple Silicon) | `.dmg` с `aarch64` в названии |
| macOS (Intel) | `.dmg` с `x64` в названии |
| Linux | AppImage, `.deb` или `.rpm` |

## Требования

- **Java:** по умолчанию Calypso сам скачивает подходящую сборку Liberica JDK, а если Liberica недоступна, берёт Java от Mojang. Устанавливать Java вручную не нужно. Можно выбрать системную Java или указать путь вручную в настройках версии.
- **Версии Minecraft:** работают все версии Minecraft.
- **Аккаунт Minecraft:** пока доступен только офлайн-запуск, поэтому аккаунт Minecraft не нужен.

## Установка

### Windows

SmartScreen может предупредить о неизвестном издателе. Нажми **Подробнее → Всё равно выполнить**.

### macOS

Сборка не подписана, поэтому macOS блокирует её при первом запуске. Открой **Системные настройки → Конфиденциальность и безопасность** и нажми **Всё равно открыть**.

### Linux

- **AppImage:** сделай файл исполняемым и запусти:
  ```bash
  chmod +x Calypso*.AppImage
  ./Calypso*.AppImage
  ```
  Нужен `webkit2gtk-4.1` в системе.
- **`.deb`** (Debian, Ubuntu, Mint): `sudo apt install ./calypso-launcher_*.deb`
- **`.rpm`** (Fedora, openSUSE): `sudo dnf install ./calypso-launcher-*.rpm`

Установка пакета `.deb` или `.rpm` через apt или dnf обычно подтягивает большую часть системных зависимостей. Если приложение не запускается из-за отсутствующей библиотеки, установи `webkit2gtk-4.1` вручную.

## Разработка

### Структура проекта

- `src/`: фронтенд на React и TypeScript
- `src-tauri/`: бэкенд на Rust и конфигурация Tauri

### Требования

Node.js 20+, Rust (stable) и [требования Tauri](https://v2.tauri.app/start/prerequisites/) для твоей системы.

### Сборка

```bash
npm ci
npm run tauri dev      # запуск в режиме разработки
npm run tauri build    # сборка установщика для твоей платформы
```

На Linux для сборки нужны `libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `librsvg2-dev` и `libayatana-appindicator3-dev`. На macOS и Windows достаточно требований Tauri.

### Вклад в проект

- **Баги:** открой issue и укажи ОС, версию Calypso, шаги для воспроизведения и логи, если они есть.
- **Pull request:** сделай fork, создай ветку и опиши изменение в PR.
- **Сообщения коммитов:** короткая тема на английском в повелительном наклонении, например `Update GitHub Actions workflow for multi-platform builds`.

## Лицензия

GPL-3.0-only. См. [LICENSE](LICENSE).

Calypso не связан с Mojang Studios и Microsoft. Minecraft — торговая марка Mojang Studios.
