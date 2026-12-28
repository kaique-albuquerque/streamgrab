<div align="center">

# StreamGrab

[![CI](https://github.com/kaique-albuquerque/streamgrab/actions/workflows/ci.yml/badge.svg)](https://github.com/kaique-albuquerque/streamgrab/actions/workflows/ci.yml)

**Local desktop and CLI tool to download and process media you have the right to access — HLS, DASH and YouTube, with MP4/MKV conversion and local Whisper transcription.**

</div>

---

> ⚠️ **Authorized use only.** Use StreamGrab only with content you have the right to download and process. StreamGrab does not break DRM (platform anti-copy protection). You are responsible for how you use it and for respecting the terms of each platform.

### 📸 Demo

#### Electron app usage for HLS downloads

![Download via HLS](assets/download_platform.gif)

#### Electron app usage for YouTube and social media

![Download via YouTube](assets/download_youtube.gif)

---

## What it does

StreamGrab is a local tool for downloading and processing media you already have access to:

- **HLS** (`.m3u8`) and **DASH** (`.mpd`) downloads with quality selection
- **YouTube and social media** via yt-dlp
- **MP4/MKV conversion** (remux, no re-encoding when possible)
- **Local Whisper transcription** (`.txt`, `.md`, `.srt`) — works fully offline after model download
- **Local subtitle translation** (EN → PT) via llama.cpp
- **Electron desktop app** with queue, history, and settings
- **CLI** for scripting and automation

## Requirements

- **Node.js 20+** — [nodejs.org](https://nodejs.org)
- **FFmpeg** — downloaded automatically by `npm install` on Windows and macOS (into `vendor/ffmpeg/`). Linux users can install it manually and add it to their PATH.

### Optional binaries

- **curl-impersonate** — for CDNs with TLS fingerprinting (e.g. MediastreamCDN). Download from <https://github.com/lexiforest/curl-impersonate/releases> and place in `streamgrab/tools/` or add to your Windows PATH. Enable with `npm run download:curl` or `--curl-impersonate`.
- **whisper.cpp** — built on first use via `npm run whisper:install` (requires CMake and a C++ compiler). Optional during `npm install`.
- **llama.cpp** — downloaded on first use via `npm run llama:install`. Optional during `npm install`.

## Install

Two ways to get StreamGrab:

### Option 1 — CLI via npm (quickest)

```powershell
npm install --global streamgrab
streamgrab --help
```

This installs the `streamgrab` CLI on your PATH. The npm package may be behind the repository version; if you need the latest changes, use Option 2.

### Option 2 — Clone the repository (desktop app and development)

```powershell
git clone https://github.com/kaique-albuquerque/streamgrab.git
cd streamgrab
npm install
```

This gives you the Electron desktop app (`npm run electron:dev`) and the full source for development. `npm install` runs a `postinstall` script that downloads FFmpeg into `vendor/ffmpeg/` (Windows and macOS). To install/update FFmpeg manually: `npm run ffmpeg:install`.

## Basic usage

### Open the desktop app

```powershell
npm run electron:dev
```

The Electron app provides a graphical interface with tabs for **Videos** (URL analysis, quality selection, destination folder, "Download now"), **Queue** (pause/resume/cancel/retry per item), **History** (persisted download records), and **Settings** (default folder, concurrent downloads, turbo, default quality, theme, language).

### Download from the CLI

```powershell
node src/index.js
```

Paste a URL, choose quality, pick a file name and destination folder.

### Non-interactive subcommands

```powershell
streamgrab <url>                                      # interactive download
streamgrab analyze <url> [--json]                     # analyze a URL
streamgrab download <url> [--output <dir>] [--turbo]  # download without prompts
streamgrab help                                       # show all commands
```

### YouTube

```powershell
npm run download:youtube
```

Paste a YouTube URL such as `https://www.youtube.com/watch?v=...` or `https://youtu.be/...`. StreamGrab lists available qualities and downloads the selected resolution. For 4K videos, it downloads video and audio separately when needed and merges them with FFmpeg without re-encoding.

### curl-impersonate (CDNs that reject non-browser TLS clients)

```powershell
npm run download:curl
# or
node src/index.js --curl-impersonate
```

See [docs/cli.md](docs/cli.md) for installing curl-impersonate and all command-line arguments.

## Documentation

| Topic | Document |
|-------|----------|
| CLI commands and arguments | [docs/cli.md](docs/cli.md) |
| Docker usage | [docs/docker.md](docs/docker.md) |
| Whisper transcription and subtitle translation | [docs/transcription.md](docs/transcription.md) |
| Troubleshooting, errors, and limitations | [docs/troubleshooting.md](docs/troubleshooting.md) |
| Release history | [CHANGELOG.md](CHANGELOG.md) |

### Electron desktop app

Besides the CLI, the app can be opened as a graphical interface (`npm run electron:dev`) with:

- **Videos** — tabs with URL analysis, quality/variant selection, destination folder and **"Download now"**
- **Queue** — real downloads with limited concurrency (1–16 simultaneous), states *waiting/downloading/paused*, **pause/resume/cancel/retry/remove** per item and global queue pause
- **History** — persisted records of every download with **open file / show in folder / download again / remove / clear**
- **Settings** — default folder, concurrent downloads, turbo, default quality, audio, theme, notifications, command on complete and history retention
- **Interface language (PT/EN/ES)** — detected from your system on first launch, changeable anytime in Settings

Queue, history and settings are persisted to disk (`settings.json`, `history.json`, `queue.json`) and restored on restart — including interrupted-download recovery (jobs come back to the queue as *waiting*).

## Development

```powershell
npm run lint        # ESLint
npm run test:unit   # unit tests
npm run test:integration  # integration tests (local servers + FFmpeg)
npm run test:e2e    # full E2E suite
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to contribute.

## License

[MIT](LICENSE)

---

### About this project

StreamGrab was created as a personal tool to save, for offline use, media the author already had access to. It is not designed to break platform protections, automate logins, or download content you don't have rights to. If a video uses DRM (Widevine, PlayReady, etc.), StreamGrab will not work with it — and that is by design.
