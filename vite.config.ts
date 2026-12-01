import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build:portable` genera un único index.html (todo embebido) que se abre con doble clic, sin servidor.
const portable = process.env.SIAT_PORTABLE === '1';

/** CSP: la aplicación solo conecta con el servidor local para guardar en SQLite. */
function csp(): Plugin {
  const policy = [
    "default-src 'self'",
    `script-src 'self'${portable ? " 'unsafe-inline'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'siat-csp',
    apply: 'build',
    transformIndexHtml: html => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), csp(), ...(portable ? [viteSingleFile()] : [])],
  build: {
    outDir: portable ? 'dist-portable' : 'dist',
    chunkSizeWarningLimit: 2000,
    copyPublicDir: !portable,
  },
  server: { port: 3000, proxy: { '/api': 'http://127.0.0.1:3001' } },
  test: { environment: 'node' },
});
