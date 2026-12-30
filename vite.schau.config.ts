import { mergeConfig } from 'vite';
import base from './vite.artifact.config.ts';
// Schauraum für die Modelle, gebaut wie das Artefakt. Gehört nicht zum Spiel, das online steht.
export default mergeConfig(base, { build: { outDir: 'dist/schau', rollupOptions: { input: 'schau.html' } } });
