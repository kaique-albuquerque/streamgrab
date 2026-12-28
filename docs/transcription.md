# Transcription and Subtitle Translation

StreamGrab can transcribe videos to text using **whisper.cpp** and translate subtitles locally using **llama.cpp** — no API key, no network after the models are downloaded.

## Video transcription (Whisper)

### From the Electron UI

1. Open the app (`npm run electron:dev`) and click the **Transcrever** tab.
2. **First time only:** in **"Modelos Whisper"** pick a model and click **"Baixar"**. Models come from the official whisper.cpp repository into the app data folder, with a progress bar, pause/resume and SHA-256 verification:
   - **tiny** (~74 MB)
   - **small** (~465 MB) — default, good speed/quality balance
   - **base** (~141 MB)
   - **medium** (~1.4 GB)
   - **large-v3** (~2.9 GB)
3. After downloading, models work **fully offline**. Models can be deleted from the same list.
4. Click **"Selecionar vídeo e transcrever"** and pick a video (or audio) file.
5. Choose the **language** (Portuguese by default, English, Spanish, etc., or auto-detect), the **Whisper model** and the **output formats** (`.txt`, `.md`, `.srt`).
6. Watch the progress bar — the card switches to **"Transcrevendo"** and shows each stage (*extracting audio → transcribing*) with the live percentage.
7. When it finishes, the transcription files appear **next to the original video**. Click the format chips to open them, or "Mostrar na pasta".

Each job card supports **cancel** (while running), **retry** (after an error) and **remove** (to clean finished items). Videos are processed **one at a time** by design — each Whisper run uses ~2 GB of RAM, so extra jobs wait in the queue.

### From the terminal (CLI)

```powershell
npm run transcribe            # interactive: pick video, language and formats
npm run whisper:install       # dev setup: builds whisper-cli + downloads the model
```

> The build step is optional during `npm install`: if CMake/compiler are missing, the postinstall only warns and the rest of the install completes. Set `WHISPER_STRICT=1` to make it fail instead. On Windows, `winget install -e --id Kitware.CMake` followed by `npm run whisper:install` enables the native engine.

## Local subtitle translation (EN → PT)

StreamGrab can translate `.srt` subtitles to Portuguese 100% locally with **llama.cpp** — no API key, no network after the model is downloaded.

1. **First time only:** in the **Traduzir legendas** card (Transcrever tab), pick a model and click **Baixar**:
   - **Qwen3-4B** (~2.4 GB) — default
   - **Qwen2.5-7B** (~4.5 GB) — optional
2. Click **🌐 Selecionar .srt e traduzir** and pick the `.srt`. The output is `video.transcription.pt.srt` **next to the original** — indices and timestamps are copied byte-for-byte, only the text changes.
3. The LLM is instructed to **condense** when the Portuguese would exceed the reading speed (17 chars/second by default), so the subtitle fits the time on screen. Segments that still don't fit are kept (never truncated) and listed in the log.

### From the terminal (CLI)

```bash
streamgrab translate video.transcription.srt
streamgrab translate video.transcription.srt --model qwen2.5-7b
npm run llama:install       # dev setup: downloads llama-server + libraries
```

> The `llama-server` install is optional during `npm install`: if the download fails, the postinstall only warns and the rest of the install completes. Set `LLAMA_SKIP_DOWNLOAD=1` to skip it (CI).

## Video container (MP4 / MKV)

By default every download is an **MP4**. In **Settings → Formato do vídeo** you can pick **MKV** instead:

| Container | When to use |
|-----------|-------------|
| **MP4** (default) | Maximum compatibility — plays anywhere, no extra step. |
| **MKV** | Lets a subtitle live as a **selectable track** in the player, with no video re-encode. |

**Subtitles with MKV:** `--subs pt --embed-subs` adds the subtitle as a **track** (`-c:v copy -c:s srt`) instead of burning it into the picture. In MP4 the historical behaviour is kept (hardcoded), since MP4 does not accept `srt` as a track universally.

CLI:

```bash
streamgrab download <url> --container mkv
streamgrab download <url> --container mp4   # explicit
```

## Converting a video you already have

Got an MP4 and need MKV (for a selectable subtitle track)? Use **Transcrever → Converter vídeo para MKV**, pick the file, and the app writes `<name>.mkv` next to it.

It is a **remux** (`-c copy`): no re-encode, no quality loss, ~1-2 s per hour of video. The original file is never touched, and an existing `.mkv` is never overwritten (`video (1).mkv` is used instead).

CLI:

```bash
streamgrab convert video.mp4
streamgrab convert video.mp4 --output /tmp
```

> If the source codec is not Matroska-compatible, the conversion fails with a clear message instead of producing a broken file.
