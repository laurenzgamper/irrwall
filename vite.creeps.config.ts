import { mergeConfig } from 'vite';
import { cpSync } from 'node:fs';
import base from './vite.artifact.config.ts';
// Schauraum für die Gegner, gebaut wie das Artefakt. Gehört nicht zum Spiel, das online steht.
export default mergeConfig(base, { build: { outDir: 'dist/creeps', rollupOptions: { input: 'creeps.html' } }, plugins: [{ name: 'three-dazu', closeBundle() { for (const f of ['three.module.js', 'three.core.js']) cpSync('node_modules/three/build/' + f, 'dist/creeps/lib/' + f); } }] });
