# DownloadAnyVideo

[Türkçe](README.tr.md) | **English**

![DownloadAnyVideo](assets/screenshot.png)

A lightweight, zero-dependency local video & audio downloader built on top of `yt-dlp` and `ffmpeg`, with a native macOS app (`Swift + WKWebView`) and a Windows Edge app mode launcher.

## Disclaimer

> [!IMPORTANT]
> This tool is intended **only for personal use and for downloading content you own or have permission to download** (such as your own uploads or Creative Commons / licensed media).
> **DRM-protected services (Netflix, Disney+, Spotify, etc.) are not supported** and this project does not bypass DRM or access controls. Users are solely responsible for complying with applicable copyright laws and platform terms of service.

## Features

- **Multilingual UI (6 Languages) & Light/Dark Theme:** Defaults to **English**, with **Turkish, Spanish, German, French, and Japanese** selectable in **Settings › Language**, plus Braun Stone (light) / Carbon (dark) themes.
- **Video & Audio Modes:**
  - **Video:** Best / 4K / 2K / 1080p / 720p MP4 with audio.
  - **Audio:** MP3 (320 kbps), M4A (source AAC), FLAC, or WAV with embedded cover art and metadata.
- **Trim & GIF Export:** Download only a specific time range (`mm:ss` – `mm:ss`), and optionally export the trimmed clip directly as an optimized `.gif`.
- **Thumbnail Download:** Save the highest-resolution cover image as `.jpg` with one click.
- **Subtitles (`.srt`):** Download subtitles (manual or auto-generated, `TR`, `EN`, `TR + EN`, or all) alongside the video.
- **Chapters:** Automatically embed chapter markers into MP4 files, or split videos with chapters into separate clips.
- **Batch URL Queue:** Paste multiple URLs at once (one per line) to queue them all together.
- **Compatible MP4 & ProRes 422 LT:** Automatically transcodes VP9/AV1/Opus streams to high-bitrate HEVC + AAC MP4 using **VideoToolbox** (macOS) or **NVIDIA NVENC** (Windows), or export directly to **ProRes 422 LT (`.mov`)** for smooth editing in video editors.
- **No Bundled Binaries:** Uses your system's `yt-dlp` and `ffmpeg` installations (installed via Homebrew on macOS or winget on Windows).

## Installation

### macOS

```bash
./kur.sh
```

The script installs missing tools (`yt-dlp`, `ffmpeg`, `node`) via Homebrew, copies the local engine to `~/Library/Application Support/Video İndirici`, and builds `~/Applications/Video İndirici.app`.
Re-run `./kur.sh` after editing source files.

### Windows

Requires Node.js installed.

```powershell
powershell -ExecutionPolicy Bypass -File kur.ps1
```

The script installs `yt-dlp` and `ffmpeg` via `winget`, copies the engine to `%LOCALAPPDATA%\VideoIndirici`, creates Start Menu & Desktop shortcuts (Edge app mode), and registers a logon task.

## Project Structure

| Path | Description |
|---|---|
| `sunucu/sunucu.mjs` | Local HTTP engine & API (`127.0.0.1:7799` only) |
| `sunucu/ytdlp.mjs` | `yt-dlp` metadata & download argument builder |
| `sunucu/isler.mjs` | Download queue, progress parsing, retry logic |
| `sunucu/donustur.mjs` | Hardware-accelerated MP4, ProRes, and GIF conversion |
| `sunucu/dil.mjs` | Server-side TR / EN localization |
| `arayuz/` | Web UI (shared by macOS app, Windows app, and browser) |
| `mac-uygulama/` | Native macOS wrapper (`main.swift`) & icon generator (`simge.swift`) |
| `kur.sh` | macOS installer & app builder |
| `kur.ps1`, `windows/simge.ps1` | Windows installer & icon generator |

## License

[MIT](LICENSE)
