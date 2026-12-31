import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, encode } from '../shared/sim.ts';
import { advise, orders } from '../shared/coach.ts';
import { because, headline, mirror } from '../client/coach.ts';
import { RACES, UNITS } from '../shared/config.ts';
const start = (race: number, n = 1) => { const s = new Sim(); for (let i = 0; i < n; i++) { s.join('P' + i); s.command(i, { k: 'race', r: (race + i) % 4 }); } s.command(0, { k: 'start', diff: 1 }); return s; };

const raises = new Set<number>();
RACES.forEach((r, race) => test(`Trainer: Wer allein mit ${r.name} jedem Rat folgt, gewinnt auf Normal`, () => {
  const s = start(race), acts = new Set<string>();
  while (s.running) {
    if (s.tick % 100 === 0) for (let k = 0; k < 30; k++) {
      const a = advise(s, 0); if (!a) break; const gold = s.players[0].gold, h = headline(a, gold), w = because(a); acts.add(a.act);
      assert.ok(h.length < 60, h); assert.ok(w.length > 20 && w.length < 210, w); assert.doesNotMatch(h + w, /ß|NaN|undefined|null|Infinity/);
      if (a.cost > gold || a.act === 'ready') break;
      for (const c of orders(a)) assert.equal(s.command(0, c), '', `${h}: ${JSON.stringify(c)}`);
      assert.equal(s.players[0].gold, gold - a.cost);
    }
    s.step();
  }
  assert.equal(s.phase, 'won'); for (const act of ['build', 'row']) assert.ok(acts.has(act), act); if (acts.has('up')) raises.add(race);
}));
// Beim Firnvolk ist der nächste Spiess fast immer mehr wert als ein Ausbau, darum gilt das nicht für jedes Volk
test('Trainer: Er rät auch zum Ausbauen', () => assert.ok(raises.size >= 3, [...raises].join()));
test('Trainer: Aus dem Spielstand kommt derselbe Rat wie aus der Partie, auch zu zweit', () => {
  const s = start(1, 2); let n = 0;
  for (let i = 0; i < 4000 && s.running; i++) { if (i % 200 === 0 && s.phase === 'build') for (const slot of [0, 1]) { const a = advise(s, slot), b = advise(mirror(encode(s)), slot); assert.deepEqual([b?.act, b?.kind, b?.cells], [a?.act, a?.kind, a?.cells]); if (a && a.cost <= s.players[slot].gold) { n++; for (const c of orders(a)) s.command(slot, c); } } s.step(); }
  assert.ok(n > 5);
});
test('Trainer: Vor Fliegenden rät er zu jemandem, der in die Luft trifft', () => {
  for (let race = 0; race < 4; race++) { const s = start(race); s.wave = 4; s.players[0].gold = 60; const a = advise(s, 0)!; assert.equal(a.act, 'build'); assert.ok(UNITS[a.kind].air, UNITS[a.kind].name); assert.equal(a.why.reason, 'air'); assert.match(because(a), /Harpyien.*noch trifft niemand/); }
});
test('Trainer: Ohne laufende Partie schweigt er', () => { const s = new Sim(); s.join('A'); assert.equal(advise(s, 0), null); assert.equal(advise(s, 5), null); });
