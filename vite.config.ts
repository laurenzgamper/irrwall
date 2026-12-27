import { defineConfig } from 'vite';
// Baut nach dist/client. Der Cloudflare-Worker liefert diesen Ordner aus.
/** Datum und Zeit des Baus, geht mit jedem Feedback mit. */
const define = { __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) };
export default defineConfig({ define, build: { outDir: 'dist/client', chunkSizeWarningLimit: 2000 }, plugins: [{ name: 'server-flag', transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'irrwall-server', content: '1' }, injectTo: 'head' }] }] });
