// Gegner laufen gleichmässig, auch wenn die Spielstände unregelmässig eintreffen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Playback } from '../client/playback.ts';
import { Sim, encode, decodeCreeps } from '../shared/sim.ts';

/** Ein Punkt läuft mit einem Feld je Sekunde Spielzeit. Liefert das kleinste und grösste Tempo je Bild nach dem Einschwingen. */
function run(rate: number, arrive: (n: number) => number, every: number) {
  const p = new Playback<number>(), v: number[] = []; let n = 1, was = 0;
  for (let i = 0; i < 900; i++) { const t = i / 60; while (arrive(n) <= t) { const tick = Math.floor(n * every * rate * 20 + 1e-6); p.push(tick, tick * 0.05, rate); n++; } const s = p.step(1 / 60, rate); if (!s) continue; const x = s.a + (s.b - s.a) * s.f; if (i > 300) v.push((x - was) * 60 / rate); was = x; }
  return [Math.min(...v), Math.max(...v)];
}
test('Gang: Verschobene Timer und ein stockendes Netz bringen niemanden ins Stocken', () => {
  for (const rate of [1, 2, 4]) for (const every of [0.05, 0.1]) {
    const [lo, hi] = run(rate, n => n * every + (n % 7) * 0.006 + (n % 40 === 0 ? 0.06 : 0), every); assert.ok(lo > 0.7 && hi < 1.35, `${rate}×, alle ${every} s: ${lo.toFixed(2)} bis ${hi.toFixed(2)}`);
  }
});
test('Gang: Angehalten steht alles, danach geht es weiter', () => {
  const p = new Playback<number>(); for (let k = 0; k < 40; k++) { p.push(k, k, 1); for (let i = 0; i < 3; i++) p.step(1 / 60, 1); }
  let s = p.step(1 / 60, 1)!; for (let i = 0; i < 300; i++) { if (i % 3 === 0) p.push(39, 39, 1); s = p.step(1 / 60, 1)!; } assert.equal(s.a, 39);
  for (let k = 40; k < 80; k++) { p.push(k, k, 1); for (let i = 0; i < 3; i++) s = p.step(1 / 60, 1)!; } assert.ok(s.a >= 72 && s.a < 80, String(s.a));
  p.push(0, 0, 1); assert.equal(p.step(1 / 60, 1)!.b, 0, 'eine neue Partie beginnt von vorn');
});
test('Gang: Orte im Spielstand sind feiner als ein Schritt', () => {
  const s = new Sim(); s.join('a'); s.command(0, { k: 'start', diff: 1 }); s.timer = 0; for (let i = 0; i < 200; i++) s.step(); assert.ok(s.creeps.length);
  const e = encode(s); decodeCreeps(e.cr, e.cf).forEach((c, i) => assert.ok(Math.hypot(c.x - s.creeps[i].x, c.y - s.creeps[i].y) < 0.0065));
});
