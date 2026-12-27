// Schreibt die Befehle einer Bot-Partie als JSON, um sie im Browser nachzuspielen.
import { play, STYLES } from './bots.ts'; import type { Log } from './bots.ts'; import { writeFileSync } from 'node:fs';
const [n, diff, seed, out] = [+process.argv[2], +process.argv[3] as 0 | 1 | 2, +process.argv[4], process.argv[5]];
const log: Log = []; const r = play(STYLES[0], n, diff, seed, log); writeFileSync(out, JSON.stringify(log)); console.log(r.won, r.wave, r.lives, log.length, r.byKind, r.spentKind);
