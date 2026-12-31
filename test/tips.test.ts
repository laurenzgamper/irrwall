import test from 'node:test'; import assert from 'node:assert/strict';
import { TIPS } from '../client/tips.ts';
import { RACES, UNITS } from '../shared/config.ts';

test('Tipps: Jedes Volk hat drei kurze Tipps, die nur eigene Leute nennen', () => {
  RACES.forEach((r, i) => {
    const tips = TIPS[i as 0 | 1 | 2 | 3]; assert.equal(tips.length, 3, r.name);
    for (const t of tips) {
      assert.ok(t.length <= 125, `Zu lang (${t.length}): ${t}`); assert.doesNotMatch(t, /ß|NaN|undefined/);
      for (const o of RACES) if (o !== r) for (const k of o.units) assert.ok(!t.includes(UNITS[k].name), `${r.name} nennt ${UNITS[k].name}`);
    }
  });
});
