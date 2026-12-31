import test from 'node:test'; import assert from 'node:assert/strict';
import { CREEP_KINDS, WAVES } from '../shared/config.ts';
import { GEGNER, cast, creep, guise } from '../client/gfx/gegner.ts';

test('Jeder Gegner einer Welle ist unter denen, die vorher gebaut werden', () => {
  for (let w = 1; w <= WAVES.length; w++) { const ready = new Set(cast(w).map(q => q.kind + q.tier)); for (const g of WAVES[w - 1].groups) for (let id = 1; id < 400; id++) assert.ok(ready.has(g.kind + guise(g.kind, w, id)), `Welle ${w}: ${g.kind} ${id}`); }
});
test('Drei Oger in Welle 14 sind alle Kriegsherren', () => { for (let id = 1; id < 100; id++) assert.equal(guise('ogre', 14, id), 2); });
test('Jede Fassung hat eine Grösse und eine Welle', () => { for (const k of CREEP_KINDS) { const e = GEGNER[k]; assert.equal(e.from.length, e.names.length); assert.equal(e.grown.length, e.names.length); } });
test('Die einfachste Form behält jedes Gelenk und ist höchstens so schwer wie die grobe', () => {
  for (const { kind, tier } of cast(15)) { const f = creep(kind, tier).root.userData.fine, plain = f.make(0), n = (s: typeof plain) => [...s.values()].reduce((a, g) => a + g.index.count, 0); assert.deepEqual([...f.low.keys()], [...plain.keys()]); assert.ok(n(f.low) < n(plain) * 0.75, `${kind} ${tier}`); }
});
