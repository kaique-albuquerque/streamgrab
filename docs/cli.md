# CLI Reference

All commands available in the StreamGrab command-line interface.

## Installation

Two ways to get StreamGrab:

### Option 1 — CLI via npm (quickest)

```powershell
npm install --global streamgrab
streamgrab --help
```

This installs the `streamgrab` CLI on your PATH. The npm package may be behind the repository version; if you need the latest changes, clone the repository instead.

### Option 2 — Clone the repository (desktop app and development)

```powershell
git clone https://github.com/kaique-albuquerque/streamgrab.git
cd streamgrab
npm install
```

> `npm install` runs a `postinstall` script that downloads FFmpeg into `vendor/ffmpeg/` (Windows and macOS). Linux users can install FFmpeg manually and add it to their PATH.

## Running the CLI

### Interactive mode

```powershell
node src/index.js
```

This starts an interactive flow: paste a URL, choose quality, pick a file name and destination folder.

### Non-interactive subcommands

The `streamgrab` binary (available on PATH when installed via npm) supports:

```powershell
streamgrab <url>                                      # interactive download
streamgrab analyze <url> [--json]                     # analyze a URL
streamgrab download <url> [--output <dir>] [--turbo]  # download without prompts
streamgrab help                                       # show all commands
```

You can also run directly:

```powershell
npm run download          # node bin/streamgrab.mjs download
npm run download:youtube  # node src/index.js --youtube
npm run download:curl     # node src/index.js --curl-impersonate
npm run download:turbo    # node src/index.js --turbo
npm run download:turbo:smart  # node src/index.js --turbo --smart-turbo
```

## Command-line arguments

```powershell
node src/index.js --referer "https://example.com/" --origin "https://example.com" --user-agent "Mozilla/5.0 ..."
```

| Argument | Description |
|----------|-------------|
| `--referer <URL>` | Sends the `Referer` header |
| `--origin <URL>` | Sends the `Origin` header |
| `--user-agent "<UA>"` | Sends the `User-Agent` header |
| `--curl-impersonate` / `--ci` | Forces curl-impersonate mode (mimics browser TLS) |
| `--cookies <file>` | Uses a `cookies.txt` (Netscape format) for authenticated content |
| `--cookies-from-browser <browser>` | Extracts cookies from the browser (`chrome`, `edge`, `firefox`, `brave`, `opera`, `vivaldi`, `chromium`...) |
| `--turbo` | Parallel chunked download (HTTP Range) on direct URLs |
| `--chunks <n>` | Number of turbo connections (default: 8) |
| `--smart-turbo` / `--no-smart-turbo` | Enables/disables Smart Turbo (adaptive concurrency) |
| `--container <mp4\|mkv>` | Final file container (overrides settings value for this download) |
| `--youtube` | Forces the YouTube adapter |
| `--help` | Shows help |

The same headers can be set in a `config.json` file in the project folder (see `config.example.json`). Command-line values take priority over the file.

## Turbo mode

By default, downloads use a single connection. Turbo mode splits direct files into parts and downloads multiple HTTP Range chunks in parallel:

```powershell
node src/index.js --turbo                 # 8 parallel connections by default
node src/index.js --turbo --chunks 16     # 16 connections
```

Turbo works on **direct URLs**: YouTube, social networks, and direct `.mp4`/`.webm` files. It does not apply to HLS (`.m3u8`) or DASH (`.mpd`). If a server does not support Range requests, StreamGrab falls back to the normal sequential flow.

## Smart Turbo

Smart Turbo adjusts the number of connections during the download:

```powershell
node src/index.js --turbo --chunks 12
node src/index.js --turbo --smart-turbo
node src/index.js --turbo --no-smart-turbo
```

In `config.json`:

```jsonc
{ "turbo": true, "turboChunks": 12, "smartTurbo": true }
```

## YouTube downloads

```powershell
npm run download:youtube
```

Paste a YouTube URL such as `https://www.youtube.com/watch?v=...` or `https://youtu.be/...`. StreamGrab lists available qualities and downloads the selected resolution. For 4K videos, it downloads video and audio separately when needed and merges them with FFmpeg without re-encoding.

YouTube and social-platform extraction is handled by **yt-dlp** through the `youtube-dl-exec` package.

## Private / authenticated content

StreamGrab can download private or restricted videos only when you already have authenticated access. It uses your session cookies:

1. **Export cookies** from your browser while logged in (e.g. with the "Get cookies.txt LOCALLY" extension).
2. **Use the file**:

   ```powershell
   node src/index.js --cookies cookies.txt
   ```

3. **Or extract directly from the browser**:

   ```powershell
   node src/index.js --cookies-from-browser chrome
   ```

If the content requires login and no cookies are provided, the program stops with instructions. DRM-protected content such as Widevine/PlayReady is not supported.

> Cookies are used only for content you already have access to. They stay on your machine and should never be shared.

## curl-impersonate mode (CDNs that reject non-browser TLS clients)

For CDNs with TLS fingerprinting (e.g. MediastreamCDN), curl-impersonate mode mimics the TLS profile of a real browser:

```powershell
npm run download:curl
# or
node src/index.js --curl-impersonate
# or
node src/index.js --ci
```

### Installing curl-impersonate (Windows)

1. Download the Windows package from <https://github.com/lexiforest/curl-impersonate/releases> (original project: <https://github.com/lwthiker/curl-impersonate>).
2. Extract the ZIP — the v2.x format ships `curl-impersonate.exe` + several `curl_chromeNNN.bat` / `curl_edgeNNN.bat` / `curl_firefoxNNN.bat` profiles.
3. Copy the folder to `streamgrab/tools/` or add it to the Windows PATH.
4. Run again with `npm run download:curl`.

> curl-impersonate does not bypass DRM (Widevine etc.) and does not automate logins or capture cookies — it only makes the TLS connection look like a browser, using the same URL you already have access to.

## mdstrm / MediastreamCDN flow

The Midia Stream player (`mdstrm.com`) protects videos with a short-lived token + session vars. If you paste a CDN URL or a player URL without the variables, the program detects it and converts it to the player URL automatically, fetching fresh variables from the public embed page.

Just paste the URL you copied from DevTools and press Enter — the rest is automatic. Remember to use `--curl-impersonate` (or `npm run download:curl`).

## Getting a `.m3u8` request URL via DevTools

1. Open the platform and **start playing** the lesson in your browser (Chrome/Edge).
2. Press `F12` to open DevTools.
3. Go to the **Network** tab.
4. In the filter field, type `m3u8` (or `media`).
5. **Play/pause** the video (or reload the page) to generate the requests.
6. Click the request ending in `.m3u8` — it may appear as `index.m3u8`, `master.m3u8`, `playlist.m3u8`, etc.
7. Right-click → **Copy → Copy request URL** and paste it into the program.

> Tokens expire fast (minutes, sometimes seconds). Paste the URL and run the download right away. If the download fails with 403, get a fresh URL.

## Master playlist × Variant playlist

| Type | What it contains |
|------|------------------|
| **Master** | List of variants (resolutions) |
| **Variant** | The actual `.ts`/`.m4s` video segments |

- If you paste a **master**, the program lists the found resolutions and lets you choose, or picks the best available (Enter).
- If you paste a **variant**, the program uses it directly.

## Where the video is saved

- By default, in the user **Downloads** folder.
- You can type another folder in the prompt; if it doesn't exist, the program creates it.
- The file name is sanitized (invalid Windows characters like `< > : " / \ | ? *` are replaced) and the `.mp4` extension is added automatically.
- If the file already exists, the program asks: **O**verwrite / **N**ew name / **C**ancel.

## MP4 quality and compatibility

1. First attempt: `-c copy` — no re-encoding, no quality loss (direct remux).
2. If the MP4 has audio incompatibility, it tries `-c copy -bsf:a aac_adtstoasc` (container fix, still no re-encoding).
3. Last resort: `-c:v copy -c:a aac` (re-encodes only the audio to AAC, preserving the video).

Audio conversion is only used when necessary.

## Interrupting with Ctrl+C

Press `Ctrl+C` at any time:

- **During a prompt**: exits the program.
- **During a download**: sends the stop command to FFmpeg (graceful shutdown) and force-kills after a few seconds if needed. No orphan processes are left behind. Partial files are removed.

## Token safety

- Sensitive URL parameters (`token`, `access_token`, `authorization`, `auth`, `sid`, `uid`, `signature`, `sig`, `key`, etc.) have their values masked (`***`) in every display.
- The full URL is never written to logs. The `downloads.log` only records date, file name, quality used, and the masked URL.
- What you paste into the prompt goes straight to Node (raw terminal mode) — PowerShell doesn't interpret `&`, `?`, `=`, `%` from the URL, so paste without worrying about escaping.
- **URL from clipboard:** if you press empty `Enter` at the ".m3u8 URL" prompt, the program automatically reads the copied URL from the clipboard (Windows).
