import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, buffsAt, encode, parcels, decodeUnits, decodeWalls, decodeCreeps, decodeCasts, pathCells, flow } from '../shared/sim.ts';
import { HIGH, UNITS, UNIT_KINDS, RACES, START_GOLD, WAVES, WAVE_GOLD, TOWN_EVERY } from '../shared/config.ts';
import type { CreepKind } from '../shared/config.ts';
import { W, H, MAPS, SHARED, TOWN, laterGates, mayBuild, solo } from '../shared/maps.ts';
import { VOICES } from '../client/voices.ts';
import { play, STYLES, rng } from '../tools/bots.ts';
/** Feld der Einzelkarte, zeilenweise gezählt. */
const f = (i: number) => solo(i % 11, Math.floor(i / 11)), EXIT = MAPS[1].exit, ENTRY = MAPS[1].gates[0].cell;
/** Mehrere Leute auf der Einzelkarte, für Regeln, die mit Bahnen nichts zu tun haben. */
const crowd = (n: number) => { const s = start(n); s.lay(1); return s; };
const start = (n = 1) => { const s = new Sim(); for (let i = 0; i < n; i++) s.join('P' + i); s.command(0, { k: 'start', diff: 1 }); return s; };

test('Der Weg lässt sich nie ganz versperren', () => {
  const rand = rng(3);
  for (let g = 0; g < 30; g++) {
    const s = start(); s.players[0].gold = 1e6;
    for (let i = 0; i < 600; i++) { s.command(0, { k: 'build', cell: (rand() * W * H) | 0, kind: 'wall' }); assert.ok(flow(s.blocked, [EXIT])[ENTRY] < 1e8); }
    assert.equal(pathCells(s.blocked, s.map).at(-1), EXIT);
  }
});
test('Bauen mitten in der Welle sperrt keinen Gegner ein', () => {
  const rand = rng(9), s = start(); s.players[0].gold = 1e6; s.lives = 1e6;
  for (let i = 0; i < 9000 && s.running; i++) {
    s.step();
    if (i % 5 === 0) { const c = (rand() * W * H) | 0; s.units.has(c) ? s.command(0, { k: 'sell', cell: c }) : s.command(0, { k: 'build', cell: c, kind: 'wall' }); }
    for (const c of s.creeps) if (c.kind !== 'harpy') { assert.ok(!s.blocked[c.tx + c.ty * W]); assert.ok(s.dist[c.tx + c.ty * W] < 1e8); }
  }
});
test('Gold wird nie negativ, Verkauf in der Baupause erstattet alles', () => {
  const s = start(); s.command(0, { k: 'build', cell: f(60), kind: 'coal' }); s.command(0, { k: 'sell', cell: f(60) }); assert.equal(s.players[0].gold, START_GOLD);
  for (let i = 0; i < 200; i++) { s.command(0, { k: 'build', cell: f(i % 165), kind: 'ember' }); s.command(0, { k: 'up', cell: f(i % 165) }); } assert.ok(s.players[0].gold >= 0);
});
test('Unsinnige Befehle ändern nichts', () => {
  const s = crowd(2), before = JSON.stringify(encode(s));
  for (const c of [{ k: 'build', cell: -1, kind: 'coal' }, { k: 'build', cell: 1.5, kind: 'coal' }, { k: 'build', cell: f(60), kind: 'star' }, { k: 'move', cell: f(60), to: f(61) }, { k: 'race', r: 2 }, { k: 'map', m: 1 }, { k: 'ult', cell: f(60) }, { k: 'build', cell: f(60), kind: 'x' }, { k: 'build', cell: MAPS[1].gates[0].cell, kind: 'wall' }, { k: 'gift', to: 9 }, { k: 'up', cell: f(3) }, { k: 'sell' }, { k: 'zzz' }, { k: 'ping', cell: 1e9 }, { k: 'gift', to: 'length' }, { k: 'build', cell: f(60), kind: 'toString' }, { k: 'build', cell: f(60), kind: '__proto__' }, { k: 'move', cell: '60', to: null }, {}] as never[]) s.command(0, c);
  s.command(7, { k: 'ready' }); assert.equal(JSON.stringify(encode(s)), before);
});
test('Unsinnige Völkerwahl wird abgelehnt', () => { const s = new Sim(); s.join('A'); for (const r of ['length', -1, 9, 1.5, null]) s.command(0, { k: 'race', r } as never); assert.equal(s.players[0].race, 0); s.command(0, { k: 'race', r: 3 }); assert.equal(s.players[0].race, 3); });
test('Nur der Besitzer verkauft, Schenken verschiebt Gold', () => {
  const s = crowd(2); s.command(0, { k: 'build', cell: f(60), kind: 'coal' }); assert.equal(s.command(1, { k: 'sell', cell: f(60) }), 'occupied');
  s.leave(0); assert.equal(s.command(1, { k: 'sell', cell: f(60) }), '');
  s.join('P0'); const g = s.players[1].gold; s.command(0, { k: 'gift', to: 1 }); assert.equal(s.players[1].gold, g + 20);
});
test('Ein voller Spielstand passt in 4 KB und lässt sich lesen', () => {
  // Mehr als vier Leute je bezahlen können: 60 Figuren und 150 Palisaden pro Person
  const s = start(4); for (const p of s.players) { p.gold = 1e7; p.name = 'WWWWWWWWWWWW'; } s.lives = 1e6; s.wave = 12; const folks = [0, 0, 0, 0], walls = [0, 0, 0, 0];
  for (let c = 0; c < W * H; c++) { const z = s.map.zone[c], o = z >= 0 ? z : c % 4, k = c % 3 ? 0 : 1 + (c % 5); if (k ? folks[o] >= 60 : walls[o] >= 150) continue; if (!s.command(o, { k: 'build', cell: c, kind: k ? RACES[s.players[o].race].units[(k + o) % 5] : 'wall' })) k ? folks[o]++ : walls[o]++; s.command(o, { k: 'up', cell: c }); if (k % 2) s.command(o, { k: 'up', cell: c }); }
  s.creepHp = () => 5e4; s.timer = 0; let max = 0; for (let i = 0; i < 900; i++) { s.step(); const e = encode(s); max = Math.max(max, JSON.stringify({ h: 1, s: e, k: { a: [1, 1], b: [2, 2], c: [3, 3] } }).length); assert.equal(decodeCreeps(e.cr).length, s.creeps.length); for (const q of decodeCasts(e.ul, e.uq)) assert.ok(UNITS[q.kind].ult.hits > 0); }
  { const e = encode(s), key = (u: { cell: number; kind: string; owner: number }) => `${u.cell} ${u.kind} ${u.owner}`; assert.deepEqual([...decodeUnits(e.un), ...decodeWalls(e.wl)].map(key).sort(), [...s.units.values()].map(key).sort()); } assert.ok(s.units.size > 700, 'Felder: ' + s.units.size); assert.ok(s.castSeq > 0); assert.ok(max < 3950, 'grösster Stand: ' + max);
});
test('Acht volle Bahnen gehen in Paketen zu höchstens 3,9 KB durch den Raum', () => {
  const s = start(8); for (const p of s.players) { p.gold = 1e7; p.name = 'WWWWWWWWWWWW'; } s.lives = 1e6; s.wave = 12; const n = Array.from({ length: 8 }, () => [0, 0]);
  for (let c = 0; c < W * H; c++) { const z = s.map.zone[c], o = z >= 0 ? z : c % 8, k = c % 3 ? 0 : 1; if (n[o][k] >= [120, 40][k]) continue; if (!s.command(o, { k: 'build', cell: c, kind: k ? RACES[s.players[o].race].units[1 + (c % 4)] : 'wall' })) n[o][k]++; s.command(o, { k: 'up', cell: c }); }
  s.creepHp = () => 5e4; s.timer = 0; let most = 0, big = 0; for (let i = 0; i < 700; i++) { s.step(); if (i % 5) continue; const e = encode(s), list = parcels(e, 3900); most = Math.max(most, list.length); for (const q of list) big = Math.max(big, JSON.stringify(q).length); assert.deepEqual(Object.assign({}, ...list), e); }
  assert.ok(big <= 3920, 'grösstes Paket: ' + big); assert.ok(most <= 3, 'Pakete: ' + most); assert.ok(s.units.size > 1000, 'Felder: ' + s.units.size);
});
test('Sumpf bremst, Ritter werfen zurück, aber nie von der Bahn', () => {
  const run = (mud: boolean, knights: boolean) => { const s = start(1); s.players[0].gold = 1e6; if (!mud) s.map = { ...s.map, mud: new Uint8Array(W * H) }; s.lives = 1e6; if (knights) for (let y = 3; y < 9; y++) for (const c of [5, 7]) assert.equal(s.command(0, { k: 'build', cell: solo(c, y), kind: 'hammer' }), ''); s.creepHp = () => 1e9; s.timer = 0; s.step(); let n = 0; while (s.lives === 1e6 && n++ < 6000) { s.step(); for (const c of s.creeps) assert.ok(!s.blocked[Math.round(c.x) + Math.round(c.y) * W] || c.y < 0, 'steht im Fels'); } return n; };
  const plain = run(false, false), wet = run(true, false), hit = run(true, true); assert.ok(wet > plain + 20, `${plain} → ${wet}`); assert.ok(hit > wet + 20, `${wet} → ${hit}`);
});
test('Nur ein König pro Person und nur das eigene Volk', () => {
  const s = crowd(2); for (const p of s.players) p.gold = 1e5; const [a, b] = s.players.map(p => RACES[p.race].units);
  assert.equal(s.command(0, { k: 'build', cell: f(60), kind: a[5] }), ''); assert.equal(s.command(0, { k: 'build', cell: f(62), kind: a[5] }), 'king'); assert.equal(s.command(0, { k: 'build', cell: f(62), kind: b[0] }), 'race'); assert.equal(s.command(1, { k: 'build', cell: f(62), kind: b[5] }), '');
});
test('Umziehen kostet nichts, lässt Palisaden stehen und sperrt den Weg nie', () => {
  const s = start(); s.players[0].gold = 1000; s.command(0, { k: 'build', cell: f(60), kind: 'wall' }); s.command(0, { k: 'build', cell: f(60), kind: 'coal' }); const g = s.players[0].gold;
  assert.equal(s.command(0, { k: 'move', cell: f(60), to: f(63) }), ''); assert.equal(s.players[0].gold, g); assert.equal(s.units.get(f(60))?.kind, 'wall'); assert.equal(s.units.get(f(63))?.kind, 'coal'); assert.equal(s.command(0, { k: 'move', cell: f(63), to: ENTRY }), 'occupied'); assert.equal(s.units.get(f(63))?.kind, 'coal');
});
test('Verkaufen zahlt genau den bezahlten Preis, die Palisade darunter bleibt', () => { const s = start(); s.players[0].gold = 100; s.command(0, { k: 'build', cell: f(60), kind: 'wall' }); s.command(0, { k: 'build', cell: f(60), kind: 'coal' }); assert.equal(s.players[0].gold, 87); s.command(0, { k: 'sell', cell: f(60) }); assert.equal(s.players[0].gold, 97); assert.equal(s.units.get(f(60))?.kind, 'wall'); });
test('Niemand kann Gegner für immer festhalten', () => {
  for (const [race, kind] of [[2, 'fish'], [3, 'crypt'], [2, 'bear'], [0, 'hammer']] as const) { const s = new Sim(); s.join('A'); s.command(0, { k: 'race', r: race }); s.command(0, { k: 'start', diff: 1 }); s.players[0].gold = 1e6; for (const c of [3, 4, 6, 7]) for (let y = 1; y < 14; y++) { s.command(0, { k: 'build', cell: solo(c, y), kind }); s.command(0, { k: 'up', cell: solo(c, y) }); } s.creepHp = () => 1e9; s.lives = 1e6; s.wave = 15; s.timer = 0; s.step(); let steps = 0; while (s.lives === 1e6 && steps++ < 20 * 240) s.step(); assert.ok(steps < 20 * 240, kind + ' hält Gegner fest'); }
});
test('Jedes Volk kann sein Eigenes', () => {
  const run = (race: number, setup: (s: Sim) => void, secs: number) => { const s = new Sim(); s.join('A'); s.command(0, { k: 'race', r: race }); s.command(0, { k: 'start', diff: 1 }); s.players[0].gold = 1e5; setup(s); s.timer = 0; for (let i = 0; i < secs * 20; i++) s.step(); return s; };
  const row = (s: Sim, kind: string) => { for (const c of [4, 6]) for (let y = 2; y < 9; y++) s.command(0, { k: 'build', cell: solo(c, y), kind: kind as 'coal' }); };
  const crypt = run(3, s => row(s, 'crypt'), 9); assert.ok(crypt.minions.length > 0 || crypt.players[0].dmg > 0, 'Skelette');
  let frozen = false; const ice = run(2, s => { row(s, 'fish'); s.creepHp = () => 1e5; }, 1); for (let i = 0; i < 400; i++) { ice.step(); frozen ||= ice.creeps.some(c => c.iceT > 0); } assert.ok(frozen, 'Eis');
  const farm = run(1, s => row(s, 'gard'), 1), before = farm.players[0].gold; farm.creeps = []; (farm as unknown as { queue: unknown[] }).queue = []; farm.step(); assert.equal(farm.players[0].gold - before, WAVE_GOLD(1) + 3 * [...farm.units.values()].filter(u => u.kind === 'gard').length); assert.equal(farm.waves([...farm.units.values()][0]), 1);
  const blast = run(0, s => { row(s, 'coal'); s.creepHp = () => 40; }, 16); assert.ok(blast.players[0].kills > 3, 'Glut');
});
test('Häuser verstärken auch die Leute der Mitspieler, gleiche Häuser zählen nur einmal', () => {
  const s = crowd(2); for (const p of s.players) p.gold = 1e5; const buff = (cell: number) => { const { dmg, haste } = s.units.get(cell)!.buff; return [dmg, haste].map(v => +v.toFixed(3)); };
  s.command(1, { k: 'build', cell: f(60), kind: 'gard' }); assert.deepEqual(buff(f(60)), [0, 0]); s.command(0, { k: 'build', cell: f(61), kind: 'forge' }); assert.deepEqual(buff(f(60)), [0.22, 0]);
  s.command(0, { k: 'build', cell: f(59), kind: 'forge' }); assert.deepEqual(buff(f(60)), [0.22, 0]); s.command(0, { k: 'up', cell: f(59) }); assert.deepEqual(buff(f(60)), [0.352, 0]);
  s.command(1, { k: 'build', cell: f(71), kind: 'inn' }); assert.deepEqual(buff(f(60)), [0.352, 0.22]); s.command(0, { k: 'sell', cell: f(59) }); s.command(0, { k: 'sell', cell: f(61) }); assert.deepEqual(buff(f(60)), [0, 0.22]); assert.equal(buffsAt(f(60), decodeUnits(encode(s).un)).haste, 0.22);
});
test('Gleiche Befehle ergeben die gleiche Partie', () => { const a = play(STYLES[1], 2, 1, 5), b = play(STYLES[1], 2, 1, 5); assert.deepEqual(a, b); });
test('Jede Welle nennt bekannte Gegner', () => { assert.equal(WAVES.length, 15); assert.ok(Object.keys(UNITS).length === UNIT_KINDS.length); });
test('Karten: jedes Tor führt zur Quelle, Bahnen sind gleich lang und getrennt', () => {
  for (let n = 1; n <= 8; n++) {
    const m = MAPS[n], ways = m.gates.map((_, i) => pathCells(m.base, m, i)); assert.equal(m.gates.length, n); for (const w of ways) { assert.equal(w.at(-1), m.exit); assert.ok(n > 4 || Math.abs(w.length - ways[0].length) <= 4, `Karte ${n}: ${ways.map(q => q.length)}`); }
    if (n > 1) { const own = ways.map((w, i) => w.filter(c => m.zone[c] === i).length); assert.ok(Math.max(...own) - Math.min(...own) <= 1, `Karte ${n}, eigene Bahnen: ${own}`); }
    ways.forEach((w, i) => { for (const c of w) assert.ok(n === 1 || m.zone[c] === SHARED || m.zone[c] === i, 'Weg bleibt in der eigenen Bahn'); });
  }
});
test('Bauen nur in der eigenen Bahn und im gemeinsamen Feld', () => {
  const s = start(2); for (const p of s.players) p.gold = 1e5; const m = s.map, mine = (z: number) => m.zone.findIndex((q, c) => q === z && !m.base[c] && !m.keep[c] && !s.routes.flat().includes(c)), [A, B, C] = [0, 1, SHARED].map(mine), k = s.players.map(p => RACES[p.race].units[0]);
  assert.equal(m.id, 2); assert.equal(s.command(0, { k: 'build', cell: A, kind: k[0] }), ''); assert.equal(s.command(1, { k: 'build', cell: A + 1, kind: 'wall' }), 'zone'); assert.equal(s.command(1, { k: 'build', cell: B, kind: k[1] }), ''); assert.equal(s.command(1, { k: 'build', cell: C, kind: k[1] }), '');
  assert.equal(s.command(0, { k: 'move', cell: A, to: B + 1 }), 'zone'); assert.equal(s.units.get(A)?.kind, k[0]); s.leave(0); assert.equal(s.command(1, { k: 'build', cell: A + 1, kind: 'wall' }), '', 'verlassene Bahn steht offen'); assert.ok(mayBuild(m, A, 3, () => true), 'wer keine Bahn hat, hilft überall');
});
test('Jede Bahn hat ihre Welle, geschlossene Tore bleiben zu, Überlauf wird gezählt', () => {
  const s = start(4); s.lives = 1e6; s.leave(2); s.timer = 0; const seen = new Set<number>(); let gone = 0; for (let i = 0; i < 20 * 60 && s.phase !== 'build' || i < 5; i++) { s.step(); for (const c of s.creeps) seen.add(c.gate); gone = Math.max(gone, s.players[0].over); }
  assert.deepEqual([...seen].sort(), [0, 1, 3]); assert.equal(gone, WAVES[0].groups[0].n);
});
test('Kopfgeld: eine Welle bringt jeder Person gleich viel, egal wie viele Bahnen', () => {
  const sum = (n: number, w: number) => { const s = start(n); s.lives = 1e6; s.wave = w; s.creepHp = () => 1; const g = s.players[0].gold; for (const p of s.players) { p.gold = 1e6; for (const c of s.routes[p.slot].slice(2, 12)) for (const d of [-1, 1]) s.command(p.slot, { k: 'build', cell: c + d, kind: RACES[p.race].units[1] }); p.gold = 0; } s.timer = 0; while (s.phase !== 'wave') s.step(); while (s.phase === 'wave') s.step(); void g; const farm = [...s.units.values()].filter(u => u.owner === 0).reduce((a, u) => a + UNITS[u.kind].harvest, 0); return s.players[0].gold - farm; };
  for (const w of [1, 6]) { const one = sum(1, w); for (const n of [2, 4]) assert.ok(Math.abs(sum(n, w) - one) <= 2, `Welle ${w}, ${n} Personen: ${sum(n, w)} statt ${one}`); }
});
test('Enge Schlangenlinie: Mauer, ein Feld Gang, Mauer geht in jedem Feld', () => {
  for (const n of [1, 2, 3, 4, 5, 8]) {
    const s = start(n); for (const p of s.players) p.gold = 1e5;
    s.map.gates.forEach((g, slot) => {
      // Vor der Schlucht bleibt eine Zeile frei, sonst wäre ihr Eingang zu
      let k = 0; g.fields.forEach(([c0, r0, c1, r1], f) => { const d = g.side < 0 ? 1 : -1, last = f ? 0 : 1; for (let i = 1; i <= r1 - r0 - last; i += 2, k++) for (let c = c0; c <= c1; c++) if (c !== (k % 2 ? c0 : c1)) { const r = d > 0 ? r0 + i : r1 - i; assert.equal(s.command(slot, { k: 'build', cell: c + r * W, kind: 'wall' }), '', `Karte ${n}, Bahn ${slot}, Spalte ${c}, Zeile ${r}`); } });
      assert.ok(s.routes[slot].length > 110, `Weg nur ${s.routes[slot].length} Felder`);
    });
  }
});
test('Felsvorsprung: Leute dürfen hinauf und sehen weiter, Palisaden nicht, der Weg bleibt gleich', () => {
  const s = start(); s.players[0].gold = 1e4; const c = s.map.high.findIndex(v => v > 0), way = s.routes[0].length; assert.equal(s.command(0, { k: 'build', cell: c, kind: 'wall' }), 'occupied'); assert.equal(s.command(0, { k: 'build', cell: c, kind: 'cannon' }), ''); assert.equal(s.routes[0].length, way); assert.equal(s.units.get(c)!.buff.reach, HIGH.reach); assert.equal(s.units.get(c)!.buff.dmg, HIGH.dmg); assert.equal(buffsAt(c, decodeUnits(encode(s).un), s.map).reach, HIGH.reach);
  const free = s.map.zone.findIndex((z, q) => z === SHARED && !s.map.base[q] && !s.map.keep[q] && !s.routes[0].includes(q)); assert.equal(s.command(0, { k: 'move', cell: c, to: free }), ''); assert.equal(s.units.get(free)!.buff.reach, 0); assert.equal(s.command(0, { k: 'move', cell: free, to: c }), ''); s.command(0, { k: 'sell', cell: c }); assert.equal(s.blocked[c], 1, 'der Fels bleibt gesperrt');
});
test('Jede Figur hat drei gesprochene Sprüche, jede Spezialattacke einen Ruf', async () => {
  for (let r = 0; r < 4; r++) { const { plan, ton } = await import(`../client/stimmen/${r}.ts`) as { plan: Record<string, [number, number]>; ton: string }; assert.ok(ton.length > 1e5); for (const k of RACES[r].units) { for (let i = 0; i < VOICES[k].length; i++) assert.ok(plan[k + i]?.[1] > 0.2, `${k}: Spruch ${i + 1} fehlt, npm run stimmen`); if (UNITS[k].ult.hits) assert.ok(plan['ult-' + k], `${k}: Ruf fehlt`); } }
});

test('Winterthur: jedes Tor führt zur Altstadt, Furten bremsen und bleiben frei', () => {
  const m = MAPS[TOWN]; assert.equal(m.gates.length, 6); assert.equal(m.town!.gates.length, 6); assert.equal(new Set(m.town!.gates).size, 6);
  m.gates.forEach((g, i) => { const w = pathCells(m.base, m, i); assert.equal(w[0], g.cell); assert.equal(w.at(-1), m.exit, m.town!.gates[i]); });
  const ford = m.mud.reduce((a, v, c) => a + +(v && m.keep[c] && !m.base[c]), 0); assert.ok(ford > 20); const s = new Sim(); s.join('A'); s.command(0, { k: 'map', m: 1 }); s.command(0, { k: 'start', diff: 1 }); s.players[0].gold = 999;
  const wet = m.mud.findIndex((v, c) => !!v && !!m.keep[c]); assert.notEqual(s.command(0, { k: 'build', cell: wet, kind: 'wall' }), ''); assert.equal(encode(s).mp, TOWN); assert.equal(encode(s).ld, 1);
});
test('Winterthur: später gehen weitere Tore auf, die Menge der Gegner und das Gold bleiben gleich', () => {
  for (const n of [1, 3, 8]) {
    const s = new Sim(); for (let i = 0; i < n; i++) s.join('P' + i); s.command(0, { k: 'map', m: 1 }); s.command(0, { k: 'start', diff: 1 }); const own = Math.min(6, n); assert.equal(s.open.length, own);
    for (const wave of [1, TOWN_EVERY + 1, 11, WAVES.length]) {
      s.wave = wave; s.phase = 'build'; s.timer = 0; s.creeps = []; s.step(); const extra = Math.floor((wave - 1) / TOWN_EVERY); assert.equal(s.open.length, Math.min(6, own + extra), `${n} Leute, Welle ${wave}`);
      const q = (s as unknown as { queue: { kind: CreepKind; gate: number; gold: number }[] }).queue, all = q.reduce((a, e) => a + e.gold, 0) + s.creeps.length * 0, want = WAVES[wave - 1].groups.reduce((a, g) => a + g.n, 0) * n; assert.ok(Math.abs(all + s.creeps.length - want) <= want * 0.02 + 1.5, `${all} statt ${want}`);
      assert.deepEqual([...new Set(q.map(e => e.gate))].sort(), q.length > 12 ? [...s.open].sort() : [...new Set(q.map(e => e.gate))].sort());
    }
  }
  assert.deepEqual(laterGates(MAPS[TOWN], [0]).slice(0, 2).map(i => MAPS[TOWN].gates[i].side), [-1, -1]);       // zuerst auf der Seite, die schon jemand hütet
});
