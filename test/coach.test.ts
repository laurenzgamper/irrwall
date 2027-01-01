import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, encode, colOf, rowOf, unitRange } from '../shared/sim.ts';
import { advise, orders } from '../shared/coach.ts';
import { because, headline, mirror } from '../client/coach.ts';
import { RACES, UNITS } from '../shared/config.ts';
const start = (race: number, n = 1, town = 0) => { const s = new Sim(); for (let i = 0; i < n; i++) { s.join('P' + i); s.command(i, { k: 'race', r: (race + i) % 4 }); } if (town) s.command(0, { k: 'map', m: town }); s.command(0, { k: 'start', diff: 1 }); return s; };

RACES.forEach((r, race) => test(`Tipps: Wer allein mit ${r.name} jedem Rat folgt, gewinnt auf Normal`, () => {
  const s = start(race), acts = new Set<string>();
  while (s.running) {
    if (s.tick % 100 === 0) for (let k = 0; k < 30; k++) {
      const a = advise(s, 0); if (!a) break; const gold = s.players[0].gold, h = headline(a, gold), w = because(a, { wave: s.wave, fight: s.phase === 'wave', alone: true }); acts.add(a.act);
      assert.ok(h.length < 60, h); assert.ok(w.length > 20 && w.length < 190, w); assert.doesNotMatch(h + w, /ß|NaN|undefined|null|Infinity/);
      if (a.cost > gold || a.act === 'ready') break;
      for (const c of orders(a)) assert.equal(s.command(0, c), '', `${h}: ${JSON.stringify(c)}`);
      assert.equal(s.players[0].gold, gold - a.cost);
    }
    s.step();
  }
  assert.equal(s.phase, 'won'); for (const act of ['build', 'up', 'row']) assert.ok(acts.has(act), act);
}));
for (const [town, heads] of [[0, 2], [0, 4], [1, 2]]) test(`Tipps: Aus dem Spielstand kommt derselbe Rat wie aus der Partie, ${town ? 'in Winterthur' : 'auf der Lichtung'} zu ${heads === 2 ? 'zweit' : 'viert'}`, () => {
  const s = start(1, heads, town); let n = 0;
  for (let i = 0; i < 4000 && s.running; i++) { if (i % 200 === 0 && s.phase === 'build') for (const slot of s.players.keys()) { const a = advise(s, slot), b = advise(mirror(encode(s)), slot); assert.deepEqual([b?.act, b?.kind, b?.cells], [a?.act, a?.kind, a?.cells]); if (a && a.cost <= s.players[slot].gold) { n++; for (const c of orders(a)) s.command(slot, c); } } s.step(); }
  assert.ok(n > 5);
});
test('Tipps: Auch allein in Winterthur gewinnt, wer jedem Rat folgt', () => {
  const s = start(1, 1, 1);
  while (s.running) { if (s.tick % 100 === 0) for (let k = 0; k < 30; k++) { const a = advise(s, 0); if (!a || a.act === 'ready' || a.cost > s.players[0].gold) break; for (const c of orders(a)) assert.equal(s.command(0, c), ''); } s.step(); }
  assert.equal(s.phase, 'won');
});
test('Tipps: Zu viert stellt er Leute ins gemeinsame Feld, wo sie mehrere Bahnen treffen', () => {
  const s = start(0, 4);
  while (s.running && s.wave < 8) { if (s.tick % 100 === 0) for (const i of s.players.keys()) for (let k = 0; k < 30; k++) { const a = advise(s, i); if (!a || a.act === 'ready' || a.cost > s.players[i].gold) break; for (const c of orders(a)) s.command(i, c); } s.step(); }
  const folk = [...s.units.values()].filter(u => UNITS[u.kind].dmg), both = folk.filter(u => s.routes.filter(way => way.some(c => (colOf(c) - colOf(u.cell)) ** 2 + (rowOf(c) - rowOf(u.cell)) ** 2 <= unitRange(u.kind, u.level) ** 2)).length > 1);
  assert.equal(s.wave, 8); assert.ok(both.length >= 4, `${both.length} von ${folk.length}`);
});
test('Tipps: Vor Fliegenden rät er zu jemandem, der in die Luft trifft', () => {
  for (let race = 0; race < 4; race++) { const s = start(race); s.wave = 4; s.players[0].gold = 200; const a = advise(s, 0)!; assert.equal(a.act, 'build'); assert.ok(UNITS[a.kind].air, UNITS[a.kind].name); assert.equal(a.why.reason, 'air'); assert.match(because(a, { wave: 4, fight: false, alone: true }), /^Gleich kommen 9 Harpyien\. .*niemand\.$/); }
});
test('Tipps: In Winterthur nennt er die Gegner aus allen Toren zusammen', () => { const s = start(0, 1, 1); s.wave = 9; s.players[0].gold = 200; const a = advise(s, 0)!; assert.equal(a.why.foe, 'harpy'); assert.equal(a.why.heads, 18); });
test('Tipps: Ohne laufende Partie schweigt er', () => { const s = new Sim(); s.join('A'); assert.equal(advise(s, 0), null); assert.equal(advise(s, 5), null); });
test('Tipps: Palisaden rät er nur, wo eigene Leute stehen, und die treffen danach mehr Weg', () => {
  const bare = start(0); bare.players[0].gold = 300; assert.notEqual(advise(bare, 0)!.act, 'row');
  const s = start(0); let tip = null;
  while (s.running && !tip) { if (s.tick % 100 === 0) for (let k = 0; k < 30; k++) { const a = advise(s, 0); if (!a || a.act === 'ready' || a.cost > s.players[0].gold) break; if (a.act === 'row') { tip = a; break; } for (const c of orders(a)) s.command(0, c); } if (!tip) s.step(); }
  assert.ok(tip); const u = s.units.get(tip.cells[0])!; assert.equal(u.owner, 0); assert.equal(u.kind, tip.kind); assert.notEqual(advise(s, 0, null, true)?.act, 'row');
  const reach = () => s.routes.flat().filter(c => (colOf(c) - colOf(u.cell)) ** 2 + (rowOf(c) - rowOf(u.cell)) ** 2 <= unitRange(u.kind, u.level) ** 2).length, was = reach(); for (const c of orders(tip)) assert.equal(s.command(0, c), ''); assert.ok(reach() > was);
});
