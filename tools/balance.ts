// npm run balance            alle Bots, 1 Spieler, Normal
// npm run balance -- 4 2     vier Spieler, Schwer
// npm run balance -- 2 1 20 1,3 winterthur     zwei Spieler auf der Winterthurer Karte, nur diese Bots
import { play, STYLES, planFor } from './bots.ts';
import { WAVES, DIFFICULTY, UNITS, RANKS } from '../shared/config.ts';
import { MAPS, TOWN } from '../shared/maps.ts';
import type { Difficulty, UnitKind } from '../shared/config.ts';
const n = +(process.argv[2] ?? 1), diff = +(process.argv[3] ?? 1) as Difficulty, games = +(process.argv[4] ?? 20), only = process.argv[5], land = process.argv[6] === 'winterthur' ? 1 : 0;
const t0 = Date.now();
console.log(`${n} Spieler, ${DIFFICULTY[diff].name}, ${games} Partien je Bot. Längster Weg im Plan: ${planFor(5, MAPS[land ? TOWN : n]).length.toFixed(0)} Felder`);
console.log('Bot                      Sieg%  Welle  Leben  Min  Weg | Verluste pro Welle ' + WAVES.map((_, i) => String(i + 1).padStart(3)).join('') + ' | Schaden pro Gold');
for (const [i, st] of STYLES.entries()) {
  if (only && !only.split(',').includes(String(i))) continue;
  const rs = Array.from({ length: st.tries === 1 ? games : Math.max(2, Math.round(games / 5)) }, (_, k) => play(st, n, diff, 100 + k * 13, undefined, land));
  const avg = (f: (r: typeof rs[0]) => number) => rs.reduce((a, r) => a + f(r), 0) / rs.length;
  const kinds = [0, 1, 2, 3, 4, 5, 6], rank = (o: Record<string, number>, r: number) => Object.entries(o).reduce((a, [k, v]) => a + (UNITS[k as UnitKind].rank === r ? v : 0), 0);
  console.log(st.name.padEnd(24), String(Math.round(avg(r => +r.won) * 100)).padStart(4) + '%', avg(r => r.wave).toFixed(1).padStart(6), avg(r => r.lives).toFixed(1).padStart(6), avg(r => r.secs / 60).toFixed(1).padStart(5), avg(r => r.path).toFixed(0).padStart(4), '|'.padEnd(20),
    WAVES.map((_, w) => { const v = avg(r => r.leaks[w + 1] ?? 0); return v ? v.toFixed(v < 10 ? 1 : 0).padStart(3) : '  .'; }).join(''), '|', kinds.map(k => `${RANKS[k]} ${(avg(r => rank(r.byKind, k)) / Math.max(1, avg(r => rank(r.spentKind, k)))).toFixed(0)} (${avg(r => rank(r.spentKind, k)).toFixed(0)}g)`).join(' '));
}
console.log(`${((Date.now() - t0) / 1000).toFixed(1)} s`);
