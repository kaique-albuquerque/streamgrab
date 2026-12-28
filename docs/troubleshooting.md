# Troubleshooting and Limitations

## Common errors

### 403 error

The server **refused the request**. The most common causes:

1. **Expired token** — the temporary URL is no longer valid. Get a new request URL from DevTools.
2. **Missing headers** — the server requires browser-like headers (`Referer`, `Origin`, `User-Agent`). Set them in `config.json` or via `--referer`/`--origin`/`--user-agent`.
3. **CDN blocking non-browser clients** — some CDNs (e.g. **mediastre.am / MediastreamCDN**, used by the Midia Stream platform) use *TLS fingerprinting*: the server detects the request didn't come from a real browser (Chrome/Firefox) and answers `403` even with valid tokens and correct headers. Use [curl-impersonate mode](cli.md#curl-impersonate-mode-cdns-that-reject-non-browser-tls-clients) to mimic a real browser's TLS profile.

The program **does not** try to bypass any of this: without a fresh token or server access, there is no download.

### Token expired

Tokens are short-lived (minutes, sometimes seconds). Paste the URL and run the download right away. If the download fails with 403, get a fresh URL from DevTools.

## Limitations (by design)

- Doesn't work with DRM-protected videos (Widevine/PlayReady) or encrypted content.
- Doesn't automate logins.
- Doesn't discover or fabricate tokens.
- Only works with URLs you provide and to which you already have authorized access.

Use only for content you have the right to download.

## Cookies

StreamGrab can use your session cookies for private or restricted content you already have access to (e.g. unlisted YouTube videos, restricted Facebook/Instagram posts). Cookies stay on your machine and should never be shared. See [Private / authenticated content](cli.md#private--authenticated-content) for how to use `--cookies` and `--cookies-from-browser`.

curl-impersonate mode, by itself, does not capture cookies or automate logins — it only makes the TLS connection look like a browser, using the same URL you already have access to.

## Authorized use

StreamGrab is a local desktop and CLI tool to download and process media you have the right to access — HLS, DASH and YouTube, with MP4/MKV conversion and local Whisper transcription.

**Use only with content you have the right to download and process.** StreamGrab does not break DRM (platform anti-copy protection). You are responsible for how you use it and for respecting the terms of each platform.
