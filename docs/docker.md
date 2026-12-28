# Docker

StreamGrab can run in Docker with Node.js and FFmpeg already inside the image. This runs the **CLI only** — it does not run the Electron desktop app.

## Build and run

```bash
docker-compose build
docker-compose run --rm streamgrab analyze "https://example.com/video.m3u8"
docker-compose run --rm streamgrab download "https://example.com/video.m3u8" --filename video
```

Downloads are written to `./downloads` on your machine, mounted as `/downloads` inside the container. The image sets `STREAMGRAB_DOWNLOAD_DIR=/downloads`, so `--output /downloads` is optional unless you want a different folder.

## Cookies

If a site requires cookies, export them to a Netscape `cookies.txt` file and mount it explicitly:

```yaml
services:
  streamgrab:
    volumes:
      - ./downloads:/downloads
      - ./cookies.txt:/cookies.txt:ro
```

Then run:

```bash
docker-compose run --rm streamgrab download "URL" --cookies /cookies.txt
```

## Notes

Docker improves reproducibility, but it is not a permanent guarantee by itself. For long-term preservation, keep the `Dockerfile`, `package-lock.json`, release artifacts, and preferably publish/version the built image, because base images and registries can change or disappear over time.
