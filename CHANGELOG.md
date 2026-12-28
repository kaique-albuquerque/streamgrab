# Changelog

All notable changes to StreamGrab will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

### Changed

- CI on GitHub Actions now runs lint, unit tests, and integration tests on pull requests and on the main branch
- Main branch protection now requires a pull request and a green CI check before merging
- README slimmed down with authorized-use framing at the top and detailed documentation moved to docs/ (CLI, Docker, transcription, troubleshooting)
- Repository description and topics updated to reflect HLS, DASH, YouTube, Electron app, CLI, MP4/MKV conversion, and local Whisper transcription

## [1.4.1] - 2026-12-11

### Added

- Electron: functional sub-tabs, collapsible models, and resilient translation
- Translation: source/target languages, tool sub-tabs, and MP4↔MKV conversion
- Electron: pt/en/es internationalization, new home page, and custom components

### Fixed

- FFmpeg extraction on Windows now falls back to 7-Zip with shared symlink

## [1.4.0] - 2026-12-09

### Added

- Electron: Files view with adaptive parallel download (up to 100 connections)
- HLS: EXT-X-BYTERANGE support in the segmented backend (~9x faster download)

### Fixed

- FFmpeg: use gyan.dev build essentials on Windows

## [1.3.9] - 2026-11-30

### Added

- Convert: convert a local video to MKV
- Container: configurable video format (MP4/MKV)
- Translation: local subtitle translation from English to Portuguese with llama.cpp

### Fixed

- DASH: download SegmentTemplate and fix analysis/preview in Electron
- UI: Download/Delete buttons now update when changing the model
- Translation: usability and stability of local translation
- Progress: download bar and percentage for HLS/DASH and queue

## [1.3.8] - 2026-11-13

### Fixed

- Progress: download bar and percentage for HLS/DASH and queue

## [1.3.7] - 2026-11-13

### Fixed

- FFmpeg: bundle portable macOS binaries
- yt-dlp: use the best variant when the batch does not choose a quality

## [1.3.6] - 2026-11-11

### Fixed

- Whisper: compile whisper-cli in Release on CI (Ninja)

## [1.3.5] - 2026-11-10

### Added

- Transcription: optimize thread count based on CPU cores

### Fixed

- CI: use supported macOS runner labels

## [1.3.4] - 2026-11-05

### Added

- Audio extraction in download + batch fixes

### Fixed

- Security: multiple path traversal fixes in Electron IPC handlers (preview, history export, disk space)
- Security: CSV formula injection fixes in history export
- Security: redact HTTP Basic Auth credentials in URL authority
- Whisper: do not abort npm install when the toolchain is missing

## [1.3.3] - 2026-11-02

### Fixed

- Transcribe: update card without needing to click Refresh

## [1.3.2] - 2026-10-27

### Added

- Social: download social networks via yt-dlp

### Fixed

- yt-dlp: emit real progress during download
- yt-dlp: accept YouTube playlist links without the shell consuming "&"
- Security: sanitize CSV formula injection with leading whitespace

## [1.3.1] - 2026-10-05

### Added

- Transcription: Electron UI, job manager, and multi-platform distribution
- Transcription: video transcription via whisper.cpp

## [1.2.1] - 2026-09-11

### Added

- macOS support

### Fixed

- Security: sanitize CRLF/NUL characters and prototype keys in normalizeHeaders

## [1.1.3] - 2026-09-09

### Added

- macOS support

## [1.1.2] - 2026-09-08

No release notes available for this version. See the [GitHub releases](https://github.com/kaique-albuquerque/streamgrab/releases) page for the full history.

## [1.1.1] - 2026-09-08

### Added

- Parallel download

### Removed

- DRM download pipeline and related scripts

### Fixed

- Security: multiple Electron IPC payload validation fixes (path traversal, credential redaction, header sanitization, and more)

Earlier versions are documented in the [GitHub releases](https://github.com/kaique-albuquerque/streamgrab/releases) page.

[1.4.1]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.3.9...v1.4.0
[1.3.9]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.3.8...v1.3.9
[1.3.8]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.3.7...v1.3.8
[1.3.7]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.3.6...v1.3.7
[1.3.6]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.3.5...v1.3.6
[1.3.5]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.3.4...v1.3.5
[1.3.4]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.3.3...v1.3.4
[1.3.3]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.3.2...v1.3.3
[1.3.2]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.2.1...v1.3.1
[1.2.1]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.1.3...v1.2.1
[1.1.3]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/kaique-albuquerque/streamgrab/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/kaique-albuquerque/streamgrab/commits/v1.1.1
