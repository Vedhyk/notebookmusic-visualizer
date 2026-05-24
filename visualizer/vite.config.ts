/// <reference types="vitest" />
import path from 'path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const pollProxyPlugin = (): Plugin => ({
  name: 'pollinations-proxy',
  configureServer(server) {
    server.middlewares.use('/api/proxy-image', async (req, res) => {
      const url = new URL(req.url || '', 'http://localhost');
      const prompt = url.searchParams.get('prompt');
      if (!prompt) {
         res.statusCode = 400;
         return res.end('Missing prompt');
      }
      const seed = Math.floor(Math.random() * 10000000);
      const targetUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1920&height=1080&nologo=true&seed=${seed}`;
      
      try {
         const response = await fetch(targetUrl, {
            headers: { "User-Agent": "NotebookMusic-Visualizer-Vite-Proxy" }
         });
         if (!response.ok) {
            res.statusCode = response.status;
            return res.end('Pollinations error');
         }
         const buffer = await response.arrayBuffer();
         res.setHeader('Content-Type', response.headers.get('content-type') || 'image/jpeg');
         res.end(Buffer.from(buffer));
      } catch (e: any) {
         res.statusCode = 500;
         res.end(e.message);
      }
    });
  }
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react(), pollProxyPlugin()],
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './test/setup.ts',
      include: ['**/*.{test,spec}.{ts,tsx}'],
    }
  };
});
