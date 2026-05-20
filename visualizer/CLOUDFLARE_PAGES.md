# Cloudflare Pages Deployment

Use these settings when connecting the GitHub repository to Cloudflare Pages.

## Build Settings

Recommended root-repo setup:

- Framework preset: `None` or `Vite`
- Root directory: `/`
- Build command: `npm run build`
- Build output directory: `dist`
- Deploy command: leave blank
- Node.js version: `22`

Alternative subdirectory setup:

- Framework preset: `Vite`
- Root directory: `visualizer`
- Build command: `npm run build`
- Build output directory: `dist`
- Deploy command: leave blank
- Node.js version: `22`

Do not use `npx wrangler deploy` as the deploy command for this Pages project. That command is for Workers deploys and will fail before the static Vite output is uploaded. For manual Pages direct upload from your computer, use `npm run deploy:pages`.

If the browser console shows requests for `/index.css` or `/index.tsx`, Cloudflare is serving the Vite source folder instead of the build output. Fix the Pages project settings above, save them, then trigger a new deployment from the latest `main` commit.

## Notes

- The MP4 export runs in the browser with WebCodecs and the File System Access API, so Cloudflare only needs to host static files.
- The `_headers` file keeps `index.html` fresh while allowing built JS/CSS/assets to be cached aggressively.
- Cloudflare Pages already provides SPA fallback behavior for direct route visits, so this project does not need a `_redirects` file.
- The root `npm run build` script builds `visualizer` and copies its output to the repository-level `dist` directory, which prevents blank deployments when Cloudflare is configured from the repo root.
- Add `GEMINI_API_KEY` in Cloudflare Pages environment variables only if you use the AI lyric features. The MP4 export feature does not need it.
