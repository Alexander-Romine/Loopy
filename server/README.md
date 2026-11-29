# Loopy Audio Proxy

Lightweight Node.js + `yt-dlp` service that streams YouTube audio to the Loopy frontend so the browser can cache it in IndexedDB and play it via native `<audio>` without mounting a YouTube `<iframe>`.

## Endpoints

- `GET /health` — returns `{ ok: true, ytdlp: "<version>" }`
- `GET /api/audio?id=<youtubeId>` — streams the best finite audio format (`m4a`/`webm`) with `X-Track-Title` and `X-Track-Artist` headers (returns `422` for live streams).

## Deploy (Railway / Render / Fly.io / VPS)

Deploy the `server/` directory using the included `Dockerfile`:

- **Railway / Render**: Create a new Web Service from this repo with root directory `server` (Docker runtime).
- **VPS / Local**:
  ```bash
  # Requires Node 20+ and yt-dlp in PATH
  node server.mjs
  ```

## Optional Environment Variables

- `PORT` (default `8787`)
- `CORS_ORIGIN` (default `*`; set to `https://loopy-music.vercel.app` in production if desired)
- `PROXY_API_KEY` (optional shared secret checked via `X-Proxy-Key`, `Authorization: Bearer ...`, or `?key=...`)
- `YOUTUBE_COOKIES` (optional Netscape-format `cookies.txt` content, raw or base64-encoded, if your cloud IP hits YouTube bot checks)
- `YT_DLP_EXTRA_ARGS` (optional space-separated flags passed to `yt-dlp`)

Once deployed, paste the service URL (e.g. `https://your-proxy.up.railway.app`) into Loopy's **Proxy** setting in the console panel, or set `VITE_AUDIO_PROXY_URL` on Vercel.
