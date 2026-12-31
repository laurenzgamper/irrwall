// Bots für die Balance. Sie benutzen dieselben Befehle wie ein Mensch.
import { Sim, flow, unitRange, helpRange, hops, unitDamage, ultDamage, upgradeCost, colOf, rowOf } from '../shared/sim.ts';
import { W, H, UNITS, CREEPS, TICK, MAX_LEVEL, WAVES, ULT_TIME, UP_DMG, RACES, KING_RING } from '../shared/config.ts';
import { MAPS, SHARED, ends, mayBuild } from '../shared/maps.ts';
import type { GameMap } from '../shared/maps.ts';
import { advise, orders, skyway, skyWatch } from '../shared/coach.ts';
import type { Command } from '../shared/sim.ts';
import type { UnitKind, Difficulty } from '../shared/config.ts';

export function rng(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Vorliebe je Rang, vom Bauern bis zum König. */
type Mix = number[];
export interface Style { name: string; rows: number; mix: Mix; tries: number; sloppy: number; race?: number; throne?: boolean; coach?: boolean; early?: boolean }     // throne: Könige stehen im gemeinsamen Feld. coach: tut genau, was der Trainer rät. early: startet jede Welle, sobald eingekauft ist

/** Sucht gute Lücken für ein Schlangenlabyrinth mit so vielen Mauerreihen in der Bahn eines Tors. */
export function planMaze(m: GameMap, gate: number, rows: number, rand: () => number, tries = 400): { cells: number[]; length: number } {
  const G = m.gates[gate], wide = G.rect[2] - G.rect[0] + 1, c0 = G.rect[0], free = flow(m.base, [m.exit])[G.cell]; if (!rows) return { cells: [], length: free };
  // Mauerreihen: eng heisst jede zweite Zeile, sonst so viele wie gewünscht, verteilt auf beide Felder
  const every = rows > 8 ? 2 : 3, ys: number[] = []; G.fields.forEach(([, r0, , r1], f) => { for (let d = 1; d <= r1 - r0 - (f ? 0 : 1); d += every) ys.push(G.side < 0 ? r0 + d : r1 - d); });      // vor der Schlucht bleibt eine Zeile frei
  if (rows < 5) ys.splice(0, ys.length, ...ys.filter((_, i) => i % 2 === 0)); if (rows > 8) tries = 1;
  let best: { cells: number[]; length: number } = { cells: [], length: 0 }, cur = ys.map((y, i) => ends(m, gate, y)[i % 2 ? 0 : 1] - c0), curL = 0;
  for (let k = 0; k < tries; k++) {
    const g = curL && rand() > 0.05 ? [...cur] : k ? ys.map(() => (rand() * wide) | 0) : [...cur]; if (curL) g[(rand() * ys.length) | 0] = (rand() * wide) | 0;
    const b = m.base.slice(), cells: number[] = [];
    ys.forEach((y, i) => { for (let x = 0; x < wide; x++) { const c = c0 + x + y * W; if (x !== g[i] && !m.base[c] && !m.keep[c]) { cells.push(c); b[c] = 1; } } });
    const l = flow(b, [m.exit])[G.cell]; if (l > 1e8) continue;
    if (l >= curL - rand() * 2) { cur = g; curL = l; }
    if (l > best.length) best = { cells, length: l };
  }
  return best;
}
const plans = new Map<string, { cells: number[]; length: number }>();
/** Der beste gefundene Plan. Wer keine eigene Bahn hat, hilft auf der ersten. */
export const planFor = (rows: number, m: GameMap = MAPS[1], slot = 0) => { const gate = slot < m.gates.length ? slot : 0, key = [m.id, gate, rows].join(); if (!plans.has(key)) plans.set(key, planMaze(m, gate, rows, rng(7), 6000)); return plans.get(key)!; };

// Ein Bot würfelt in jeder Baupause `tries` Kaufpläne aus, spielt für jeden die nächsten
// Wellen durch und nimmt den besten. tries = 1 heisst: er baut nach Gefühl.
export function clone(s: Sim): Sim {
  const n = new Sim();
  const { command: _c, ...plain } = s as Sim & { command?: unknown };
  Object.assign(n, plain, {
    players: s.players.map(p => ({ ...p })), blocked: s.blocked.slice(), dist: s.dist.slice(),
    units: new Map([...s.units].map(([k, t]) => [k, { ...t }])), creeps: [], shots: [], casts: [], minions: [], pings: [], leaks: [], hits: [], blows: [], bangs: [], queue: [], patches: [],
  });
  return n;
}
function cover(path: number[], cell: number, kind: UnitKind, lv: number, airNeed: number, m: GameMap, gates: number[]) {
  const r2 = (UNITS[kind].summon ? 1.5 : unitRange(kind, lv)) ** 2, x = colOf(cell), y = rowOf(cell); let n = 0;
  const far = Math.min(9, UNITS[kind].line) + Math.sqrt(r2);
  path.forEach((c, i) => {
    const dx = colOf(c) - x, dy = rowOf(c) - y, d2 = dx * dx + dy * dy; if (d2 > r2) return; n++; if (!UNITS[kind].line) return;
    // Wer durch eine Reihe schiesst, gehört ans Ende eines geraden Stücks: Wie viele Felder liegen von hier aus hintereinander?
    const l = Math.sqrt(d2) || 1; for (let k = Math.max(0, i - 6); k < Math.min(path.length, i + 7); k++) { const a = colOf(path[k]) - x, b = rowOf(path[k]) - y, t = (a * dx + b * dy) / l; if (t > 0 && t <= far && Math.abs(a * dy - b * dx) / l < 0.5) n += 0.25; }
  });
  if (UNITS[kind].air) for (const g of gates) for (const [ax, ay] of skyway(m, g)) if ((ax - x) ** 2 + (ay - y) ** 2 <= r2) n += airNeed;
  return n;
}
const ALL = Array.from({ length: W * H }, (_, i) => i);
interface Plan { walls: number; w: Mix; up: number; rows: number[]; noise: number; air: number; keep: number; crown: number }
const pickPlan = (st: Style, rand: () => number): Plan => {
  const w = st.mix.map(m => m * (0.15 + rand() * 1.7));
  const rows = Array.from({ length: st.rows ? 10 : 0 }, (_, i) => i).sort(() => rand() - 0.5);
  if (rand() < 0.5) rows.sort((a, b) => a - b);
  return { walls: st.rows ? rand() * 0.7 : 0, w, up: 0.4 + rand() * 1.8, rows, noise: st.sloppy, air: rand() * 0.6, keep: rand() < 0.15 ? rand() * 0.6 : 0, crown: w[5] ? 4 + Math.floor(rand() * 4) : 99 };
};
function spend(s: Sim, slot: number, st: Style, pl: Plan, rand: () => number) {
  const me = s.players[slot], m = s.map, gate = slot < m.gates.length ? slot : 0, maze = planFor(st.rows, m, slot).cells, mine = (c: number) => mayBuild(m, c, slot, q => !!s.players[q]?.online), throne = UNITS[RACES[me.race].units[5]];
  // Ab Welle `crown` legt der Bot einen Teil für den König zurück und stellt ihn an den besten Platz.
  const saving = s.kings(slot) < 1 && s.wave >= pl.crown, rich = saving && me.gold >= throne.cost, budget = rich ? me.gold : me.gold * (1 - pl.keep) * (saving ? 0.4 : 1);
  // Harpyien stehen in der Vorschau. Wer etwas kann, spart rechtzeitig auf jemanden, der sie trifft.
  const watch = st.sloppy < 0.5 ? skyWatch(s, slot) : null;
  let used = watch && !watch.now ? Math.max(0, budget - Math.max(0, watch.spare)) : 0, wall = 0;
  const did = (cost: number) => { used += cost; };
  const ys = [...new Set(maze.map(rowOf))];
  if (pl.walls && !rich && !watch?.now && s.units.size + s.players.length > 2 && [...s.units.values()].some(u => u.owner === slot && u.kind !== 'wall'))      // zuerst jemand, der kämpft, dann Palisaden
    outer: for (const i of pl.rows) for (const c of maze.filter(c => rowOf(c) === ys[i])) {
      if (wall + UNITS.wall.cost > budget * pl.walls) break outer;
      if (!s.units.has(c) && !s.command(slot, { k: 'build', cell: c, kind: 'wall' })) { wall += UNITS.wall.cost; did(UNITS.wall.cost); }
    }
  for (let guard = 0; guard < 60; guard++) {
    // Wer etwas kann, spart auf teure Leute, statt alles sofort für billige auszugeben. Neulinge kaufen, was gerade geht.
    const left = budget - used, soon = st.sloppy < 0.5 && s.wave > 2 ? left + 26 * s.wave : left; if (left < 10) break;
    // Wer etwas kann, sieht auch die Wege der anderen: Im gemeinsamen Feld trifft eine Figur mehrere Bahnen.
    const sky = m.town ? [...s.open, ...(s.nextDoor >= 0 ? [s.nextDoor] : [])] : [gate], path = m.town ? sky.flatMap(i => s.routes[i]) : st.sloppy < 0.5 && m.gates.length > 1 ? [...s.routes[gate], ...s.routes.flatMap((r, i) => (i === gate ? [] : r.filter(c => m.zone[c] === SHARED)))] : s.routes[gate], opts: { v: number; cost: number; f: () => boolean; later?: boolean }[] = [];
    const roomy = maze.filter(c => { const t = s.units.get(c); return !t || t.kind === 'wall'; }).length > 8, ledge = (c: number) => !!m.high[c] && mine(c) && !s.units.has(c), cells = maze.length && roomy && !(m.town && (s.open.length > s.players.length || s.nextDoor >= 0)) ? [...maze, ...ALL.filter(c => ledge(c) || (st.sloppy < 0.5 && m.gates.length > 1 && m.zone[c] === SHARED && !m.base[c] && !m.keep[c] && !path.includes(c)))] : ALL.filter(c => ledge(c) || (mine(c) && !m.base[c] && !m.keep[c] && !path.includes(c)));
    // Wer etwas kann, mischt: Mit jedem Turm derselben Art wird der nächste davon weniger reizvoll.
    RACES[me.race].units.forEach((kind, hi) => {
      const like = pl.w[hi] * (st.sloppy < 0.5 ? 0.72 ** s.count(slot, kind) : 1) * (rich && hi === 5 ? 50 : 1) * (watch?.now && !used && kind === watch.kind ? 50 : 1), cost = UNITS[kind].cost; if (!like) return;
      if (cost <= soon && !s.allowed(slot, kind)) {
        let bc = -1, bv = 0;
        for (const c of st.throne && hi === 5 && m.gates.length > 1 ? ALL.filter(c => m.zone[c] === SHARED && !m.base[c] && !m.keep[c] && !path.includes(c)) : cells) {
          const t = s.units.get(c); if (t ? t.kind !== 'wall' : !m.high[c] && (s.blocked[c] || m.keep[c])) continue;
          const v = UNITS[kind].rank === 6 ? helped(s, c, kind, 0, 1, path) / worth(kind, 1) * (1 - pl.noise * rand()) : cover(path, c, kind, 1, pl.air, m, sky) * (m.high[c] ? 1.25 : 1) * (UNITS[kind].rank === 5 ? 1 + 0.1 * [...s.units.values()].filter(q => q.kind !== 'wall' && q.owner === slot && (colOf(q.cell) - colOf(c)) ** 2 + (rowOf(q.cell) - rowOf(c)) ** 2 <= KING_RING ** 2).length : 1) * (1 - pl.noise * rand()); if (v > bv) { bv = v; bc = c; }
        }
        if (bc >= 0) opts.push({ v: ((bv * like) / cost) * worth(kind, 1) * (cost > left ? 0.5 : 1), cost, later: cost > left, f: () => !s.command(slot, { k: 'build', cell: bc, kind }) });
      }
      let ut = -1, uv = 0, uc = 0;
      for (const t of s.units.values()) if (t.kind === kind && t.owner === slot && t.level < MAX_LEVEL) {
        const c = upgradeCost(kind, t.level); if (c > soon) continue;
        const v = (UNITS[kind].rank === 6 ? helped(s, t.cell, kind, t.level, t.level + 1, path) : cover(path, t.cell, kind, t.level + 1, pl.air, m, sky) * (worth(kind, t.level + 1) - worth(kind, t.level))) / c * (1 - pl.noise * rand());
        if (v > uv) { uv = v; ut = t.cell; uc = c; }
      }
      if (ut >= 0) opts.push({ v: uv * pl.w[hi] * pl.up * (uc > left ? 0.5 : 1), cost: uc, later: uc > left, f: () => !s.command(slot, { k: 'up', cell: ut }) });
    });
    if (!opts.length) break;
    opts.sort((a, b) => b.v - a.v); if (opts[0].later) break;
    let ok = false; for (const o of opts) if (o.f()) { did(o.cost); ok = true; break; }
    if (!ok) break;
  }
}
/** Mehrwert eines Hauses: Anteil am Schaden aller Nachbarn, die es noch nicht haben, oder am Stück Weg in seinem Umkreis. */
function helped(s: Sim, cell: number, kind: UnitKind, from: number, to: number, path: number[]) {
  const h = UNITS[kind].help!, r2 = helpRange(kind, to) ** 2, folk = [...s.units.values()].filter(u => UNITS[u.kind].dmg), at = (k: UnitKind, lv: number, l: number) => {
    const d = UNITS[k]; if (l < 1) return 0; const i = l - 1;
    return (h.reach?.[i] ?? 0) * 0.35 + (h.frost && d.race === 2 ? (5 - h.frost[i]) * 0.1 : 0) + (h.charge?.[i] ?? 0) * (lv >= d.ult.from ? 0.25 : 0) + (h.grow ? (h.full![i] - (d.race === 1 ? 0.6 : 0)) * 0.6 : 0);
  }; let sum = 0;
  for (const u of folk) if ((colOf(u.cell) - colOf(cell)) ** 2 + (rowOf(u.cell) - rowOf(cell)) ** 2 <= r2 && !(from === 0 && [...s.units.values()].some(q => q.kind === kind && (colOf(q.cell) - colOf(u.cell)) ** 2 + (rowOf(q.cell) - rowOf(u.cell)) ** 2 <= unitRange(kind, q.level) ** 2))) sum += cover(path, u.cell, u.kind, u.level, 0, s.map, [0]) * worth(u.kind, u.level) * (at(u.kind, u.level, to) - at(u.kind, u.level, from));
  const way = h.melt ? h.melt[to - 1] - (from ? h.melt[from - 1] : 0.3) : h.bones ? (h.bones[to - 1] - (from ? h.bones[from - 1] : 0)) * 0.2 : 0;
  if (way > 0) { const seen = path.filter(c => (colOf(c) - colOf(cell)) ** 2 + (rowOf(c) - rowOf(cell)) ** 2 <= r2), all = folk.reduce((a, u) => a + seen.filter(c => (colOf(c) - colOf(u.cell)) ** 2 + (rowOf(c) - rowOf(u.cell)) ** 2 <= unitRange(u.kind, u.level) ** 2).length * worth(u.kind, u.level), 0); sum += all * way * 0.6; }
  return sum;
}
/** Grobe Schätzung des Schadens pro Sekunde samt Spezialattacke und Bremswirkung. */
const worth = (k: UnitKind, lv: number) => {
  const d = UNITS[k], u = d.ult; if (d.rank === 6) return 1; if (d.summon) return unitDamage(k, lv) * (1 + lv) / d.cd * 6;
  const n = hops(k, lv), many = d.cone ? 2.6 : d.nova ? 3.2 : d.line ? 1.8 + Math.min(4, d.line) * 0.5 : d.splash ? 1 + d.splash * 1.3 : n ? 1 + (n - 1) * (d.fall < 1 ? 0.45 : 0.6) + d.bump : 1;
  return unitDamage(k, lv) / d.cd * many * (1 + d.airBonus * 0.25) * (1 + d.execute * 0.4) * (d.curse ? 1.3 : 1) * (d.race === 1 ? 1.25 : 1) * (1 - 0.35 * (1 - d.pierce)) + d.burn * UP_DMG[lv - 1] * many * 0.6 + (lv >= u.from ? ultDamage(k, lv) * u.hits * 0.8 / ULT_TIME : 0) + d.slow * 25 * (1 + 0.3 * lv);
};
/** Spielt die nächsten Wellen ohne weitere Käufe durch: je kleiner der Wert, desto besser. */
function danger(s: Sim, ahead: number): number {
  let sum = 0;
  for (let k = 0; k < ahead; k++) {
    if (!s.running) break;
    s.lives = 1000; for (const p of s.players) p.ready = true;
    let guard = 0, d = 0; const wave = s.wave;
    while (s.wave === wave && s.running && guard++ < 6000) {
      s.step();
      if (guard % 10 === 0) { for (const c of s.creeps) { const g = s.map.gates[c.gate].cell, full = s.dist[g], pr = CREEPS[c.kind].fly ? 1 - (Math.hypot(c.tx - c.x, c.ty - c.y) + (c.leg ? Math.hypot(c.tx - colOf(s.map.exit), c.ty - rowOf(s.map.exit)) : 0)) / (Math.abs(rowOf(g) - rowOf(s.map.exit)) + Math.abs(colOf(g) - colOf(s.map.exit)) * 0.7) : 1 - Math.min(1, s.dist[c.tx + c.ty * W] / full); if (pr > 0.5) d += (pr - 0.5) * CREEPS[c.kind].lives * 0.02; } }
    }
    sum += ((1000 - s.lives) * 1 + d) * [1, 0.45, 0.2][k];
  }
  return sum;
}
export interface Result { won: boolean; wave: number; lives: number; leaks: number[]; byKind: Record<string, number>; spentKind: Record<string, number>; secs: number; path: number; gold: number }
export type Log = { tick: number; wave: number; slot: number; c: Command }[];
export function play(style: Style, n: number, diff: Difficulty, seed: number, log?: Log, land = 0): Result {
  const s = new Sim(), rand = rng(seed);
  if (log) { const cmd = s.command.bind(s); s.command = (slot, c) => { const no = cmd(slot, c); if (!no) log.push({ tick: s.tick, wave: s.wave, slot, c }); return no; }; }
  for (let i = 0; i < n; i++) { s.join('Bot' + i); s.command(i, { k: 'race', r: style.race ?? (seed + i) % 4 }); }
  if (land) s.command(0, { k: 'map', m: land }); s.command(0, { k: 'start', diff });
  let planned = 0, late = 0;
  while (s.running) {
    if (s.phase === 'build' && planned !== s.wave) {
      planned = s.wave; late = 0;
      for (let i = 0; i < n; i++) {
        if (style.coach) { obey(s, i); continue; }
        if (rand() < style.sloppy * 0.3) continue;                 // eine Pause verschlafen
        let best: Plan | null = null, bs = Infinity;
        for (let k = 0; k < style.tries; k++) {
          const pl = pickPlan(style, rand);
          if (style.tries === 1) { best = pl; break; }
          const c = clone(s); spend(c, i, style, pl, rng(1)); const v = danger(c, 3);
          if (v < bs) { bs = v; best = pl; }
        }
        spend(s, i, style, best!, style.tries === 1 ? rand : rng(1));
      }
      if (style.early) for (const p of s.players) p.ready = true;
    }
    if (style.coach && s.phase === 'wave' && s.tick % 100 === 0) for (let i = 0; i < n; i++) obey(s, i);
    if (!style.coach && s.phase === 'wave' && s.tick % 200 === 0 && late++ < 6 && style.tries === 1) {
      const i = (rand() * n) | 0; if (rand() > style.sloppy) spend(s, i, style, { ...pickPlan(style, rand), walls: 0 }, rand);  // mitten in der Welle nachkaufen
    }
    s.step();
  }
  const byKind: Record<string, number> = {}, spentKind: Record<string, number> = {};
  for (const t of s.units.values()) { byKind[t.kind] = (byKind[t.kind] ?? 0) + t.dmg; spentKind[t.kind] = (spentKind[t.kind] ?? 0) + t.spent; }
  return { won: s.phase === 'won', wave: s.wave, lives: s.lives, leaks: s.leaks, byKind, spentKind, secs: s.tick * TICK, path: s.routes[0].length, gold: s.players[0].gold };
}
/** Folgt dem Trainer, solange er etwas rät, das sich gerade bezahlen lässt. */
export function obey(s: Sim, slot: number) { for (let k = 0; k < 60; k++) { const a = advise(s, slot); if (!a || a.act === 'ready' || a.cost > s.players[slot].gold) return; if (!orders(a).filter(c => !s.command(slot, c)).length) return; } }
const all: Mix = [1, 1, 1, 1, 1, 1.4, 1], ohne = (r: number) => all.map((m, i) => (i === r ? 0 : m)), nur = (...r: number[]) => all.map((m, i) => (r.includes(i) ? m : 0));
const T = 14;
export const STYLES: Style[] = [
  { name: 'Profi: Labyrinth + Mix', rows: 5, mix: all, tries: T, sloppy: 0 },
  { name: 'Geübt: nach Gefühl',     rows: 5, mix: all, tries: 1, sloppy: 0.2 },
  { name: 'Neuling: halbes Lab.',   rows: 3, mix: all, tries: 1, sloppy: 0.6 },
  { name: 'Neuling: kein Labyr.',   rows: 0, mix: all, tries: 1, sloppy: 0.6 },
  { name: 'Profi ohne Labyrinth',   rows: 0, mix: all, tries: T, sloppy: 0 },
  { name: 'Geübt: nur Glutklan',    rows: 5, mix: all, tries: 1, sloppy: 0.2, race: 0 },
  { name: 'Geübt: nur Dornhain',    rows: 5, mix: all, tries: 1, sloppy: 0.2, race: 1 },
  { name: 'Geübt: nur Firnvolk',    rows: 5, mix: all, tries: 1, sloppy: 0.2, race: 2 },
  { name: 'Geübt: nur Schatten',    rows: 5, mix: all, tries: 1, sloppy: 0.2, race: 3 },
  { name: 'Profi nur Bauern',       rows: 5, mix: nur(0, 1), tries: T, sloppy: 0 },
  { name: 'Profi ohne Schützen',    rows: 5, mix: ohne(1), tries: T, sloppy: 0 },
  { name: 'Profi ohne Ritter',      rows: 5, mix: ohne(2), tries: T, sloppy: 0 },
  { name: 'Profi ohne Geschütz',    rows: 5, mix: ohne(3), tries: T, sloppy: 0 },
  { name: 'Profi ohne Magier',      rows: 5, mix: ohne(4), tries: T, sloppy: 0 },
  { name: 'Profi ohne Haus',        rows: 5, mix: ohne(6), tries: T, sloppy: 0 },
  { name: 'Profi ohne König',       rows: 5, mix: ohne(5), tries: T, sloppy: 0 },
  { name: 'Geübt: enge Schlange',   rows: 9, mix: all, tries: 1, sloppy: 0.2 },
  { name: 'Profi: enge Schlange',   rows: 9, mix: all, tries: T, sloppy: 0 },
  ...RACES.map((r, i): Style => ({ name: `Trainer: ${r.name}`, rows: 0, mix: all, tries: 1, sloppy: 0, race: i, coach: true })),
];
export { WAVES };
