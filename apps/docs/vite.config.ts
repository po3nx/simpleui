import { defineConfig } from 'vite';

/**
 * `DOCS_BASE` dipakai build GitHub Pages (project page berada di
 * `/simpleUI/`). Default `/` agar dev server dan E2E statis tetap sama.
 */
export default defineConfig({
  base: process.env['DOCS_BASE'] ?? '/',
  build: {
    outDir: 'dist',
    sourcemap: true,
    target: 'es2022',
  },
});
