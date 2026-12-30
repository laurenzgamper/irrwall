import { defineConfig } from 'vite';
import { copyFileSync, mkdirSync } from 'node:fs';
// Fassung zum Antesten ohne Server: lesbarer Code, Three.js als eigene Datei daneben.
/** Datum und Zeit des Baus, geht mit jedem Feedback mit. */
const define = { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) };
export default defineConfig({ define,
  base: './', publicDir: false, build: { outDir: 'dist/artifact', assetsInlineLimit: 1e6, minify: false, cssMinify: false, modulePreload: false, rollupOptions: { external: ['three'], output: { entryFileNames: 'game.js', chunkFileNames: c => `stimmen-${c.name}.js`, assetFileNames: '[name][extname]' } } },
  plugins: [{
    name: 'three-daneben',
    transformIndexHtml: { order: 'post', handler: h => h.replace('<link rel="stylesheet"', '<script type="importmap">{"imports":{"three":"./lib/three.module.js"}}</script>\n<link rel="stylesheet"').replace(/<script type="module"[^>]*><\/script>\s*/, '').replace('</body>', '<script type="module" src="./game.js"></script>\n</body>').replaceAll(' crossorigin', '') },
    closeBundle() { const out = process.env.SCHAU ? 'dist/schau' : 'dist/artifact'; mkdirSync(out + '/lib', { recursive: true }); for (const f of ['three.module.js', 'three.core.js']) copyFileSync('node_modules/three/build/' + f, out + '/lib/' + f); },
  }],
});
