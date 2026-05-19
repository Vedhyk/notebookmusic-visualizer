# Cloudflare Pages Deployment

Use these settings when connecting the GitHub repository to Cloudflare Pages.

## Build Settings

- Framework preset: `Vite`
- Root directory: `visualizer`
- Build command: `npm run build`
- Build output directory: `dist`
- Node.js version: `22`

## Notes

- The MP4 export runs in the browser with WebCodecs and the File System Access API, so Cloudflare only needs to host static files.
- The `_headers` file keeps `index.html` fresh while allowing built JS/CSS/assets to be cached aggressively.
- The `_redirects` file sends direct route visits back to the app shell.
- Add `GEMINI_API_KEY` in Cloudflare Pages environment variables only if you use the AI lyric features. The MP4 export feature does not need it.
