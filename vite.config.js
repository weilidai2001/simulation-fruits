import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The build inlines everything (three.js, font, code, thumbnails) into one dist/index.html
// so it can be opened by double-clicking, with no server.
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { target: 'es2022', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 5000 },
});
