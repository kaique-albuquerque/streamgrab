# Troubleshooting and Limitations

## Common errors

### 403 error

The server **refused the request**. The most common causes:

1. **Expired token** — the temporary URL is no longer valid. Get a new request URL from DevTools.
2. **Missing headers** — the server requires browser-like headers (`Referer`, `Origin`, `User-Agent`). Set them in `config.json` or via `--referer`/`--origin`/`--user-agent`.
3. **CDN blocking non-browser clients** — some CDNs (e.g. **mediastre.am / MediastreamCDN**, used by the Midia Stream platform) use *TLS fingerprinting*: the server detects the request didn't come from a real browser (Chrome/Firefox) and answers `403` even with valid tokens and correct headers. In that case the download via FFmpeg is refused by the server itself — but the curl-impersonate mode solves it (see below), as long as you use the **player URL** (with `at=web-app` + the `uid/sid/pid/av` variables from the console), not the raw CDN URL (which gives `403` even in a browser).

The program **does not** try to bypass any of this: without a fresh token or server access, there is no download.

### Token expired

Tokens are short-lived (minutes, sometimes seconds). Paste the URL and run the download right away. If the download fails with 403, get a fresh URL from DevTools.

## Limitations (by design)

- Doesn't work with DRM-protected videos (Widevine/PlayReady) or encrypted content.
- Doesn't automate logins or capture cookies.
- Doesn't discover or fabricate tokens.
- Only works with URLs you provide and to which you already have authorized access.

Use only for content you have the right to download.

## Where the video is saved

- By default, in the user **Downloads** folder.
- You can type another folder in the prompt; if it doesn't exist, the program creates it.
- The file name is sanitized (invalid Windows characters like `< > : " / \ | ? *` are replaced) and the `.mp4` extension is added automatically.
- If the file already exists, the program asks: **O**verwrite / **N**ew name / **C**ancel.

## Interrupting with Ctrl+C

Press `Ctrl+C` at any time:

- **During a prompt**: exits the program.
- **During a download**: sends the stop command to FFmpeg (graceful shutdown, the file is closed correctly) and, if needed, force-kills after a few seconds. **No orphan processes are left behind.** Partial files are removed.

## Token safety

- Sensitive URL parameters (`token`, `access_token`, `authorization`, `auth`, `sid`, `uid`, `signature`, `sig`, `key`, etc.) have their values **masked** (`***`) in every display.
- The full URL is **never** written to logs. The `downloads.log` (created in the project folder) only records date, file name, quality used, and the **masked** URL.
- What you paste into the prompt goes straight to Node (raw terminal mode) — PowerShell doesn't interpret `&`, `?`, `=`, `%` from the URL, so **paste without worrying about escaping**. Don't build FFmpeg commands manually in PowerShell.
- **URL from clipboard:** if you press empty `Enter` at the ".m3u8 URL" prompt, the program automatically reads the copied URL from the clipboard (Windows). Useful when pasting doesn't work (e.g. running via `ntl`).

## curl-impersonate mode (bypass non-browser client blocking)

For CDNs with *TLS fingerprinting* (item 3 above), the program provides an extra mode that **mimics the TLS profile of a real browser (Chrome)** when making requests. FFmpeg is only used to **remux the files locally**; it does not touch the network, so the blocking does not apply.

### How it works

1. The program detects/uses the **curl-impersonate** binary — **v2.x** format (`curl-impersonate.exe` + `curl_<browser><version>.bat` profiles; the old v1.x format, `curl_chrome*.exe`, is also supported).
2. It downloads the master playlist and the segment playlist with the mimicked TLS (profile `chrome146` by default, with a fallback list).
3. It downloads the **segments** (and AES-128 keys / init segments, if any) in parallel, with retries.
4. It generates a **local playlist** pointing to the downloaded files and FFmpeg remuxes to `.mp4` (with the same mode fallback: `-c copy` → `aac_adtstoasc` → `-c:a aac`).

### How to enable it

- **Automatically:** on `403`, the program asks if you want to try curl-impersonate mode.
- **Forced:** run with `npm run download:curl` (or `node src/index.js --curl-impersonate`, or `--ci`).

### Installing curl-impersonate (Windows)

1. Go to <https://github.com/lexiforest/curl-impersonate/releases> (original project: <https://github.com/lwthiker/curl-impersonate>) and download the Windows package (e.g. `curl-impersonate-win64.zip`).
2. Extract the ZIP — the **v2.x** format ships `curl-impersonate.exe` + several `curl_chromeNNN.bat` / `curl_edgeNNN.bat` / `curl_firefoxNNN.bat` profiles.
3. Copy the folder to **one** of these options:
   - inside this project, at `streamgrab\tools\`; or
   - add the folder to the Windows PATH.
4. Run again with `npm run download:curl`.

> ⚠️ **Important:** curl-impersonate **does not** bypass DRM (Widevine etc.) and **does not** automate logins or capture cookies — it only makes the TLS connection look like a browser, using the same URL you already have access to. **Check the platform's terms of service** before using, as downloading may not be allowed by it.

## mdstrm / MediastreamCDN flow (Midia Stream platform)

The Midia Stream player (`mdstrm.com`) protects videos with a **short-lived token (OTE) + session vars** generated when the page loads. **Copying a `.m3u8` URL straight from DevTools gives `403` for everything** (even for a real browser), because the variables (`pid`, `sid`, `uid`, `access_token`) in that URL are tied to the player session and expire/become invalid outside of it.

### ✅ The program converts automatically

If you paste a CDN URL (`...cdn.mdstrm.com/...`) or a player URL without the variables, the program **detects it by itself** and converts it to the player URL — fetching fresh variables from the public embed page (`mdstrm.com/embed/<videoId>`), no login or cookies needed:

```
[mdstrm] Midia Stream URL detected (videoId 6a03573096d73ba91827573a).
[mdstrm] Fetching player credentials from the public embed to generate fresh tokens...
[mdstrm] Player URL generated: https://mdstrm.com/video/6a03573096d73ba91827573a.m3u8?at=web-app&uid=***&sid=***&pid=***&av=v7.0.86
```

**Just paste the URL you copied from DevTools and press Enter** — the rest is automatic. Remember to use `--curl-impersonate` (or `npm run download:curl`).

### Manual (optional, if automatic conversion fails)

1. Open the video page on the platform (e.g. `https://mdstrm.com/embed/<videoId>`) **or** the lesson page on the site.
2. In DevTools, console, read the player variables: `MDSTRMUID`, `MDSTRMSID`, `MDSTRMPID`, `VERSION` (e.g. `v7.0.86`).
3. Build the player URL:

   ```
   https://mdstrm.com/video/<videoId>.m3u8?at=web-app&uid=<MDSTRMUID>&sid=<MDSTRMSID>&pid=<MDSTRMPID>&av=<VERSION>
   ```

4. Paste **that** URL into the program (with `--curl-impersonate`). The server responds with the master playlist containing **fresh tokens** per variant; the program downloads everything and remuxes to `.mp4`.

> 💡 The generated tokens last a few hours; if you get `403` halfway through, the program re-does the conversion on the next run.
> 🔒 **Honest limitation:** DRM (Widevine/PlayReady) is not bypassed — this only works with regular HLS streaming videos.

## Authorized use

StreamGrab is a local desktop and CLI tool to download and process media you have the right to access — HLS, DASH and YouTube, with MP4/MKV conversion and local Whisper transcription.

**Use only with content you have the right to download and process.** StreamGrab does not break DRM (platform anti-copy protection). You are responsible for how you use it and for respecting the terms of each platform.
