import test from 'node:test'; import assert from 'node:assert/strict';
import { Governor, LEVELS } from '../client/quality.ts';
import { judge, goal } from '../client/bench.ts';
/** Spielt `secs` Sekunden mit einem Computer, dessen Bildrate nur von der Stufe abhängt. */
const run = (g: Governor, fps: (level: number) => number, secs: number) => { const seen: number[] = []; for (let t = 0; t < secs * 1000;) { const ms = 1000 / fps(g.level); g.push(ms); t += ms; if (seen.at(-1) !== g.level) seen.push(g.level); } return seen; };

test('Ein neues Gerät beginnt auf Niedrig und ist nach rund 20 Sekunden auf Voll', () => { const g = new Governor(); assert.equal(LEVELS[g.level].name, 'Niedrig'); assert.deepEqual(run(g, () => 60, 20), [1, 2, 3, 4]); run(g, () => 60, 60); assert.equal(g.level, 4); });
test('Ein schwacher Computer landet auf der höchsten flüssigen Stufe und pendelt nicht', () => {
  const by = [60, 58, 44, 30, 18]; for (const start of [undefined, 3, 4]) { const g = new Governor('', start), seen = run(g, l => by[l], 600); assert.equal(g.level, 1); assert.ok(seen.length < 12, 'Wechsel: ' + seen.join()); }
});
test('Sehr tiefe Bildrate senkt sofort um zwei Stufen', () => { const g = new Governor('', 4); run(g, l => (l > 2 ? 12 : 60), 6); assert.equal(g.level, 2); });
test('Bringt Senken nichts, kehrt die Grafik zurück', () => { const g = new Governor('', 3); const seen = run(g, () => 30, 40); assert.ok(g.level >= 3); assert.ok(Math.min(...seen) <= 1); });
test('Bildschirme mit 30, 50 oder 144 Hz bekommen auch schöne Grafik', () => { for (const hz of [30, 50, 144]) { const g = new Governor(); run(g, () => hz, 60); assert.equal(g.level, 4, hz + ' Hz'); } });
test('Bei 144 Hz steigt die Grafik nicht, wenn keine Luft mehr ist', () => { const g = new Governor(); assert.deepEqual(run(g, l => [144, 130, 65, 40, 20][l], 300), [1, 2]); });
test('Von Hand gewählte Stufe bleibt', () => { const g = new Governor('', 3); g.choose(4); run(g, () => 15, 60); assert.equal(g.level, 4); g.choose(-1); run(g, l => (l > 1 ? 15 : 60), 8); assert.ok(g.level <= 2); });
test('Ein Tabwechsel zählt nicht als Ruckler', () => { const g = new Governor('', 3); run(g, () => 60, 5); g.push(45000); run(g, () => 60, 3); assert.ok(g.level >= 3); });
test('Der nächste Start beginnt mit dem, was in einer Welle flüssig lief', () => {
  const g = new Governor(); let kept = ''; g.onKeep = m => (kept = m); run(g, () => 60, 60); assert.equal(new Governor(kept).level, 2, 'Das Menü allein beweist wenig');
  g.enter(); assert.equal(g.level, 2); g.play = true; run(g, () => 60, 60); assert.equal(new Governor(kept).level, 4); g.enter(); assert.equal(g.level, 4);
});
test('Was zu viel war, probiert auch der nächste Start erst spät wieder', () => {
  const by = [60, 60, 60, 40, 20], g = new Governor(); let kept = ''; g.onKeep = m => (kept = m); g.play = true; run(g, l => by[l], 60); assert.equal(g.level, 2);
  const h = new Governor(kept); assert.deepEqual(run(h, l => by[l], 100), [2]); const strong = new Governor(kept); run(strong, () => 60, 400); assert.equal(strong.level, 4);
});
test('Ein schwächer gewordenes Gerät ist nach wenigen Sekunden wieder flüssig', () => { const g = new Governor('4:5:0'); assert.equal(g.level, 4); run(g, l => [60, 60, 30, 18, 12][l], 14); assert.equal(g.level, 1); });
test('Unbrauchbares im Speicher zählt nicht', () => { for (const m of ['a3', '9:9:9', 'null']) assert.equal(new Governor(m).level, 1); });
test('Solange die nächste Stufe entsteht, wechselt nichts', () => { const g = new Governor(); g.busy = true; assert.deepEqual(run(g, () => 20, 30), [1]); });

const read = (l: [number, number][]) => l.map(([mio, fps], i) => ({ count: i * 60, fine: Math.min(3, i), tris: mio * 1e6, fps, low: fps, gpu: null }));
test('Leistungstest: Eine starke Karte bekommt extrem feine Figuren, auch von weiter weg', () => { const v = judge(read([[1, 60], [2, 60], [9, 60], [30, 60], [70, 58], [140, 31]])); assert.deepEqual([v.finest, v.gain, v.end], [3, 3, 'eingebrochen']); assert.equal(v.most, 70e6); });
test('Leistungstest: Eine schwache Karte bleibt bei groben oder feinen Figuren', () => { assert.equal(judge(read([[1, 60], [2, 60], [3, 40]])).finest, 0); assert.equal(judge(read([[1, 60], [4.5, 57], [9, 40]])).finest, 1); });
test('Leistungstest: Wer schon ohne Figuren ruckelt, bekommt die grobe Stufe', () => { const v = judge(read([[1, 22], [2, 15]])); assert.equal(v.finest, 0); assert.equal(v.fps, 22); });
test('Leistungstest: Ein Bildschirm mit 144 Hz muss nur 55 Bilder halten, einer mit 50 Hz deren 45', () => { assert.equal(goal(144), 55); assert.equal(goal(50), 45); });
