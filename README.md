# Lumen Player

[![Latest Release](https://img.shields.io/github/v/release/mouant8/lumen-player?label=Release&color=38bdf8)](https://github.com/mouant8/lumen-player/releases/latest)
[![Platform](https://img.shields.io/badge/Platform-Windows%20x64-0078D6)](https://github.com/mouant8/lumen-player/releases)
[![Support on Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20mouant8-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/mouant8)

A lightweight, minimalist, hardware-accelerated desktop video player for Windows powered by **`libmpv`**, **Tauri v2 (Rust)**, **React 19**, **TypeScript**, and **Tailwind CSS**.

---

## Features

- **Native `libmpv` Engine (`hwdec=auto-safe`):** Embedded directly into the native Win32 window for smooth playback across `MP4`, `MKV`, `WebM`, `AVI`, `MOV`, `FLV`, `WMV`, `TS`, `M4V`, and more.
- **Minimalist Frameless Dark UI:** Auto-hiding glassmorphic controls (2s inactivity fade), real-time frame scrubbing, speed selector (`0.5x – 2.0x`), audio/subtitle track switcher, and volume boost.
- **Built-in Auto-Updater:** Checks **GitHub Releases** automatically (and on click via **Updates** in the title bar) with cryptographically signed one-click updates (`Update & Restart`).
- **Developer Tip Support:** Direct Ko-fi link built into the app ([ko-fi.com/mouant8](https://ko-fi.com/mouant8)).
- **Shortcuts:** `Space` (Play/Pause), `Left / Right` (Seek -5s / +5s), `Up / Down` (Volume), `M` (Mute), `F` or Double-click (Fullscreen), `Ctrl+O` (Open File), `Esc` (Exit Fullscreen).

---

## Download & Install (Windows x64)

1. Download **`Lumen_<version>_x64-setup.exe`** (or `.msi`) from the [Latest Release](https://github.com/mouant8/lumen-player/releases/latest).
2. Run the installer (`C:\Program Files (x86)\Lumen Player` by default).
3. Future updates can be installed directly inside the app via **Updates → Update & Restart**.

---

## Build from Source

### Prerequisites
- Windows 10 / 11 (x64)
- Node.js (LTS) & npm
- Rust & Cargo (`rustup`)
- Visual Studio 2022 Build Tools (*Desktop development with C++*)

```powershell
# Verify toolchain
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1 -VerifyOnly

# Install npm dependencies, fetch libmpv-2.dll, and build installer
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1 -CreateShortcut
```

Or run in development mode:
```powershell
npm run setup:mpv
npm run tauri dev
```

---

## Support the Project

If Lumen Player saves you time, you can support ongoing development at:  
**[https://ko-fi.com/mouant8](https://ko-fi.com/mouant8)**
