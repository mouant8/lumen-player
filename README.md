<div align="center">

<img src="src-tauri/icons/app-icon.png" alt="Lumen Player Icon" width="96" />

# Lumen Player

**A lightweight, distraction-free video player for Windows — powered by `libmpv` with hardware decoding, glassmorphic controls, and signed auto-updates.**

[![Latest Release](https://img.shields.io/github/v/release/mouant8/lumen-player?label=Download&color=38bdf8&style=for-the-badge)](https://github.com/mouant8/lumen-player/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/Windows-x64-0078D6?style=for-the-badge&logo=windows)](https://github.com/mouant8/lumen-player/releases)
[![Support on Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20mouant8-FF5E5B?style=for-the-badge&logo=ko-fi&logoColor=white)](https://ko-fi.com/mouant8)

[Download Latest Installer](https://github.com/mouant8/lumen-player/releases/latest) · [Report an Issue](https://github.com/mouant8/lumen-player/issues) · [Tip on Ko-fi](https://ko-fi.com/mouant8)

</div>

---

## Preview

| Video Playback & Glassmorphic OSD | Minimalist Welcome Screen |
| :---: | :---: |
| ![Lumen Player Playback](docs/preview-player.png) | ![Lumen Player Home](docs/preview-home.png) |

---

## Why Lumen Player?

- **Ultra-Light Native Footprint:** Built with **Tauri v2 (Rust)** + **React** + **Tailwind CSS**, keeping memory usage tiny while launching almost instantly.
- **Hardware-Accelerated `libmpv` Engine:** Renders directly inside a native Win32 child window (`hwdec=auto-safe`) for smooth playback of high-bitrate 4K/HDR videos and multi-track audio/subtitles.
- **Zero Bloat, Zero Telemetry:** No ads, no codecs to hunt down separately, no account required, and no tracking.
- **Real-Time Scrubbing:** Drag the timeline indicator to preview frames smoothly in real time with hover timestamp tooltips.
- **Signed In-App Auto-Updater:** Checks **GitHub Releases** automatically and installs signed updates (`Update & Restart`) inside the app.

---

## Supported Formats

Plays virtually any video or audio format supported by **`libmpv` / FFmpeg**, including:

- **Containers:** `.mp4`, `.mkv`, `.webm`, `.mov`, `.avi`, `.flv`, `.wmv`, `.m4v`, `.ts`, `.m2ts`, `.mpg`, `.mpeg`, `.ogv`, `.3gp`
- **Audio & Subtitles:** Multi-track audio switching, embedded & external subtitles (`.srt`, `.ass`, `.vtt`), playback speed (`0.5x – 2.0x`), and volume control up to `130%`.

---

## Quick Download & Install (Windows x64)

1. Download **`Lumen_<version>_x64-setup.exe`** (or `.msi`) from [**GitHub Releases**](https://github.com/mouant8/lumen-player/releases/latest).
2. Run the installer (defaults to `C:\Program Files (x86)\Lumen Player`, includes Windows "Open with" video file associations).
3. Whenever a new version ships, click **Updates → Update & Restart** in the top bar.

---

## Keyboard & Mouse Shortcuts

| Shortcut | Action |
|---|---|
| `Space` | Play / Pause |
| `Left` / `Right` | Seek `-5s` / `+5s` |
| `Up` / `Down` | Volume Up / Down |
| `M` | Mute / Unmute |
| `F` or Double-click | Toggle Fullscreen |
| `Esc` | Close active menu / Exit Fullscreen |
| `Ctrl + O` | Open video file (or drag & drop anywhere) |

---

## Build from Source

### Prerequisites
- **Windows 10 / 11 (x64)**
- **Node.js (LTS)** & `npm`
- **Rust & Cargo** ([rustup.rs](https://rustup.rs/))
- **Visual Studio 2022 Build Tools** (*Desktop development with C++*)

```powershell
# 1. Verify toolchain prerequisites
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1 -VerifyOnly

# 2. Install npm packages, download libmpv-2.dll, and build release + installers
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1 -CreateShortcut
```

Run in development mode:
```powershell
npm run setup:mpv
npm run tauri dev
```

---

## License & Third-Party Notices

- Lumen Player source code is licensed under the **MIT License** ([LICENSE](LICENSE)).
- Bundled **`libmpv-2.dll`** (`mpv` / `FFmpeg` build from [`shinchiro/mpv-winbuild-cmake`](https://github.com/shinchiro/mpv-winbuild-cmake)) is redistributed unmodified under **GPLv3 / LGPL** — see [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) and [GPLv3_LICENSE.txt](GPLv3_LICENSE.txt).

---

## Support the Project

Lumen Player is free to use. If it makes watching or reviewing videos faster and cleaner for you, feel free to buy me a coffee!

[![Buy Me a Coffee on Ko-fi](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ko--fi.com%2Fmouant8-FF5E5B?style=flat-square&logo=ko-fi&logoColor=white)](https://ko-fi.com/mouant8)
