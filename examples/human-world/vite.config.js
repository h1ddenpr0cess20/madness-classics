import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const at = (path) => fileURLToPath(new globalThis.URL(path, import.meta.url));

// The classics are the ones in this repository; `madness-engine` is the one it has installed.
export default defineConfig({
  base: './',
  resolve: { alias: [
    { find: /^madness-classics\/(characters|props|moods|buildings)$/, replacement: at('../../src/$1/index.js') },
    { find: /^madness-classics\/(.+)$/, replacement: at('../../src/$1.js') },
  ] },
  server: { fs: { allow: ['../../..'] } },
  optimizeDeps: { exclude: ['madness-engine'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
});
