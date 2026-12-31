// Der Trainer: schaut sich die Lage an und rät zum nächsten sinnvollen Schritt.
// Er kennt keine Namen und keine festen Baupläne. Alles rechnet er aus `config.ts`, der Karte und dem, was schon steht.
// Ändern sich Preise, Werte, Wellen oder Völker, ändert sich sein Rat von selbst. Die Sätze dazu stehen in `client/coach.ts`.
import { Sim, flow, pathCells, bridgeShut, buffsAt, unitDamage, unitRange, ultDamage, upgradeCost, colOf, rowOf } from './sim.ts';
import { UNITS, CREEPS, WAVES, RACES, W, H, MAX_LEVEL, UP_DMG, UP_AURA, KING_AURA, BURN_TIME, ULT_TIME, ARMOR_GROWTH, LANE_SWARM, WAVE_GOLD, RISE } from './config.ts';
import { ends, mayBuild } from './maps.ts';
import type { GameMap } from './maps.ts';
import type { Command } from './sim.ts';
import type { Aura, CreepKind, FolkKind, UnitKind } from './config.ts';

/** Warum dieser Schritt hilft. Je nach Art sind andere Angaben gefüllt. */
export interface Why {
  foe?: CreepKind; heads: number; wave: number;   // der Gegner, gegen den es am meisten bringt
  reason: 'air' | 'armor' | 'swarm' | 'boss' | 'plain' | 'help' | 'harvest';
  answer: number;                                 // so viele eigene oder fremde Leute treffen diesen Gegner schon
  short: boolean;                                 // sie kommt nach grober Rechnung noch durch
  reach: number;                                  // Felder des Wegs in Reichweite
  spot: 'high' | 'wall' | 'free'; neighbours: number; longer: number; bonus: number;
}
export interface Advice { act: 'build' | 'up' | 'row' | 'ready'; kind: UnitKind; cells: number[]; level: number; cost: number; why: Why }

/** Punkte unter den drei Flugbahnen eines Tors, etwa ein Feld auseinander. */
const skies = new Map<string, [number, number][]>();
export function skyway(m: GameMap, gate: number) {
  const key = m.id + ':' + gate; let l = skies.get(key); if (l) return l; const G = m.gates[gate], sx = colOf(G.cell), sy = rowOf(G.cell), my = G.side < 0 ? G.rect[3] : G.rect[1], ex = colOf(m.exit), ey = rowOf(m.exit), one = m.gates.length === 1, out: [number, number][] = [];
  const line = (x0: number, y0: number, x1: number, y1: number) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) out.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]); };
  for (const o of [-2, 0, 2]) { line(sx + o, sy, sx + o, my); line(sx + o, my, ex + (one ? o : o * 0.4), ey); } l = out; skies.set(key, l); return l;
}

/** So weit schaut der Trainer voraus, und so wichtig ist ihm jede Welle. */
const AHEAD = [1, 0.7, 0.45, 0.25];
/** Eine Gruppe Gegner, die durch ein Tor kommt. `gap` ist ihr Abstand in Feldern, `need` ihre Lebenspunkte zusammen, `have` der Schaden, den alle Leute an ihr machen. */
interface Foe { gate: number; kind: CreepKind; wave: number; n: number; gap: number; every: number; armor: number; need: number; have: number; weight: number }
type Spot = { cell: number; kind: FolkKind; level: number };

const near = (a: number, b: number, r: number) => (colOf(a) - colOf(b)) ** 2 + (rowOf(a) - rowOf(b)) ** 2 <= r * r + 1e-6;
/** Wie viele Felder eines Wegs in Reichweite liegen. */
function cover(way: number[], cell: number, r: number) { let n = 0; const x = cell % W, y = (cell / W) | 0, q = r * r + 1e-6; for (const c of way) { const dx = (c % W) - x, dy = ((c / W) | 0) - y; if (dx * dx + dy * dy <= q) n++; } return n; }
/** Dasselbe für die Flugbahnen. Die ändern sich nie, darum merkt sich der Trainer das Ergebnis. */
const seen = new Map<number, number>();
function coverSky(m: GameMap, gate: number, cell: number, r: number) { const key = ((m.id * 8 + gate) * W * H + cell) * 512 + Math.round(r * 20); let v = seen.get(key); if (v !== undefined) return v; let n = 0; const x = cell % W, y = (cell / W) | 0, q = r * r + 1e-6; for (const [a, b] of skyway(m, gate)) if ((a - x) ** 2 + (b - y) ** 2 <= q) n++; seen.set(key, (v = n / 3)); return v; }

/** Schaden, den eine Figur an einer Gruppe macht, bis sie vorbei ist. `len` ist die Strecke in Reichweite. */
function harm(k: UnitKind, lv: number, b: Aura, f: Foe, len: number): number {
  const d = UNITS[k], c = CREEPS[f.kind]; if (!len || !d.dmg || !(c.fly ? d.air : d.ground)) return 0;
  const time = len / c.speed + (f.n - 1) * f.every, room = (r: number) => 1 + Math.min(f.n - 1, (2 * r) / f.gap) * 0.7;
  const many = d.cone ? room(unitRange(k, lv) / 2) : d.nova ? room(unitRange(k, lv)) : d.splash ? room(d.splash) : d.chain ? 1 + Math.min(d.chain, f.n) * 0.7 - 0.7 : 1;
  const hit = (raw: number) => Math.max(raw * 0.25, raw - f.armor * (1 - d.pierce)), raw = unitDamage(k, lv) * (1 + b.dmg) * (1 + d.execute * 0.4) * (c.fly ? 1 + d.airBonus : 1);
  const u = d.ult, extra = lv >= u.from ? (ultDamage(k, lv) * u.hits * 0.8 * room(u.radius) * (1 + b.charge)) / ULT_TIME : 0;
  const dps = (d.summon ? hit(raw) * RISE.hits[lv - 1] : hit(raw) * many) * (1 + b.haste) / d.cd + d.burn * UP_DMG[lv - 1] * (1 + b.dmg) * many * Math.min(1, BURN_TIME / d.cd);
  return Math.min(1.5 * f.need, (dps + extra) * time);
}

/** Der nächste sinnvolle Schritt für diese Person. `last` ist der vorige Rat: Er bleibt stehen, solange nichts deutlich besser ist. */
export function advise(s: Sim, slot: number, last: Advice | null = null): Advice | null {
  const me = s.players[slot], m = s.map; if (!me || !s.running) return null;
  const isOn = (i: number) => !!s.players[i]?.online, mine = (c: number) => mayBuild(m, c, slot, isOn), units = [...s.units.values()], folk = units.filter(u => u.kind !== 'wall') as (typeof units[0] & Spot)[];
  // Wer eine eigene Bahn hat, hütet sie. In der Stadt und ohne eigene Bahn zählen alle offenen Tore.
  const gates = !m.town && slot < m.gates.length ? [slot] : [...s.open, ...(s.nextDoor >= 0 ? [s.nextDoor] : [])], ways = s.routes;
  const foes = scout(s, gates); if (!foes.length) return null;
  const reachOf = (k: UnitKind, lv: number, b: Aura) => (UNITS[k].summon ? 1.5 : unitRange(k, lv) + b.reach);
  const walked = new Map<number, number>(), len = (f: Foe, cell: number, r: number) => { if (CREEPS[f.kind].fly) return coverSky(m, f.gate, cell, r); const key = (f.gate * W * H + cell) * 512 + Math.round(r * 20); let v = walked.get(key); if (v === undefined) walked.set(key, (v = cover(ways[f.gate], cell, r))); return v; };
  const does = (u: Spot, b: Aura) => foes.map(f => harm(u.kind, u.level, b, f, len(f, u.cell, reachOf(u.kind, u.level, b))));
  const now = new Map(folk.map(u => [u.cell, does(u, buffsAt(u.cell, units, m))])); for (const v of now.values()) v.forEach((d, i) => (foes[i].have += d));

  const left = WAVES.length - s.wave, income = WAVE_GOLD(s.wave) + WAVES[s.wave - 1].groups.reduce((a, g) => a + CREEPS[g.kind].gold * g.n, 0);
  /** Nutzen: Wer schon genug Schaden abbekommt, zählt kaum noch. Darum rät der Trainer von selbst zu dem, was fehlt. */
  const gain = (add: number[]) => { let sum = 0, top = 0, best = 0; add.forEach((d, i) => { if (!d) return; const f = foes[i], v = f.weight * Math.log((f.have + d + f.need * 0.25) / (f.have + f.need * 0.25)); sum += v; if (v > top) { top = v; best = i; } }); return { sum, best }; };
  let best: Advice | null = null, bv = 0;
  const offer = (a: Omit<Advice, 'why'>, value: number, why: () => Why, price = a.cost) => {
    const wait = Math.max(0, a.cost - me.gold) / income, stay = last && last.act === a.act && last.kind === a.kind && last.cells[0] === a.cells[0] ? 1.3 : 1;
    if (wait > 1.6) return; const v = (value / Math.max(3, price)) * stay / (1 + wait * 1.5); if (v > bv) { bv = v; best = { ...a, why: why() }; }
  };
  const reason = (i: number, k: UnitKind, cell: number, r: number, over: Partial<Why> = {}): Why => {
    const f = foes[i], c = CREEPS[f.kind], d = UNITS[k], spread = d.splash || d.chain || d.cone || d.nova;
    return { foe: f.kind, heads: f.n, wave: f.wave, answer: [...now.values()].filter(v => v[i] > 0).length, short: f.have < f.need, reach: Math.round(len(f, cell, r)), spot: m.high[cell] ? 'high' : s.units.has(cell) ? 'wall' : 'free', neighbours: 0, longer: 0, bonus: 0,
      reason: c.fly ? 'air' : f.n <= 3 && f.kind !== 'troll' ? 'boss' : c.armor && d.pierce >= 0.4 ? 'armor' : f.n >= 12 && spread ? 'swarm' : 'plain', ...over };
  };

  // ---------- Leute ausbauen ----------
  for (const u of folk) if (u.owner === slot && u.level < MAX_LEVEL) {
    const up = { ...u, level: u.level + 1 }, old = now.get(u.cell)!, cost = upgradeCost(u.kind, u.level);
    if (UNITS[u.kind].aura) { const h = helps(up, u.level); offer({ act: 'up', kind: u.kind, cells: [u.cell], level: u.level + 1, cost }, gain(h.add).sum, () => reason(gain(h.add).best, u.kind, u.cell, 0, { reason: 'help', neighbours: h.n })); continue; }
    const b = buffsAt(u.cell, units, m), add = does(up, b).map((d, i) => d - old[i]), g = gain(add); offer({ act: 'up', kind: u.kind, cells: [u.cell], level: u.level + 1, cost }, g.sum, () => reason(g.best, u.kind, u.cell, reachOf(u.kind, up.level, b)));
  }
  /** Was ein Haus oder ein König den Nachbarn bringt. */
  function helps(h: Spot, from: number) {
    const a = UNITS[h.kind].aura, king = UNITS[h.kind].rank === 5, add = foes.map(() => 0); let n = 0; if (!a && !king) return { add, n };
    const k = a ? (a.dmg + a.haste + a.reach * 0.35 + a.charge * 0.25) * (UP_AURA[h.level - 1] - (from ? UP_AURA[from - 1] : 0)) : KING_AURA.haste, r = a ? unitRange(h.kind, h.level) : KING_AURA.range;
    for (const u of folk) if (u.cell !== h.cell && UNITS[u.kind].dmg && near(u.cell, h.cell, r) && (from || !folk.some(q => (a ? q.kind === h.kind : UNITS[q.kind].rank === 5) && near(q.cell, u.cell, a ? unitRange(q.kind, q.level) : r)))) { n++; now.get(u.cell)!.forEach((d, i) => (add[i] += d * k)); }
    return { add, n };
  }

  // ---------- Neue Leute ----------
  const onWay = new Set(gates.flatMap(g => ways[g])), rows = lines(m, gates), free: number[] = [];
  for (let c = 0; c < W * H; c++) { const t = s.units.get(c); if ((t ? t.kind === 'wall' : m.high[c] || (!m.base[c] && !m.keep[c] && !onWay.has(c))) && mine(c)) free.push(c); }
  const spots = free.map(cell => ({ cell, b: buffsAt(cell, units, m), tidy: m.high[cell] || s.units.has(cell) || rows.has(rowOf(cell)) || !gates.some(g => m.zone[cell] === g) ? 1 : 0.8 }));     // zwischen den Mauerreihen stehen Leute im Weg
  const thin: { f: Foe; fly: boolean; miss: number }[] = []; for (const f of foes) { const fly = CREEPS[f.kind].fly, v = f.weight / (f.have / f.need + 0.25) / CREEPS[f.kind].speed, old = thin.find(q => q.f.gate === f.gate && q.fly === fly); if (old) old.miss += v; else thin.push({ f, fly, miss: v }); }
  for (const kind of RACES[me.race].units) {
    const d = UNITS[kind]; if (s.allowed(slot, kind) || d.cost - me.gold > income * 1.6) continue; const top: { v: number; cell: number; add: number[]; b: Aura; n: number }[] = [];
    // Zuerst grob: Wo liegt viel Weg in Reichweite, auf dem noch Schaden fehlt? Nur die besten Plätze rechnet der Trainer genau durch.
    const some = d.aura || spots.length <= 40 ? spots : spots.map(q => { const r = reachOf(kind, 1, q.b); let v = 0; for (const p of thin) if (p.fly ? d.air : d.ground) v += p.miss * len(p.f, q.cell, r); return { q, v: v * q.tidy * (1 + q.b.dmg) * (1 + q.b.haste) }; }).sort((a, b) => b.v - a.v).slice(0, 40).map(x => x.q);
    for (const { cell, b, tidy } of some) {
      const h = helps({ cell, kind, level: 1 }, 0), own = d.aura ? foes.map(() => 0) : does({ cell, kind, level: 1 }, b), slow = d.slow ? foes.map((f, i) => own[i] && (f.have * d.slow * 2 * len(f, cell, reachOf(kind, 1, b))) / Math.max(1, ways[f.gate].length)) : null;
      const add = own.map((v, i) => v + h.add[i] + (slow ? slow[i] : 0)); top.push({ v: gain(add).sum * tidy, cell, add, b, n: h.n });
    }
    top.sort((a, b) => b.v - a.v); const t = top.slice(0, 6).find(q => q.v > 0 && !s.canBuild(q.cell, kind)); if (!t) continue;
    const crop = d.harvest * Math.min(8, left), g = gain(t.add).best;       // wer Ernte bringt, zahlt einen Teil des Preises zurück
    offer({ act: 'build', kind, cells: [t.cell], level: 1, cost: d.cost }, t.v, () => reason(g, kind, t.cell, reachOf(kind, 1, t.b), d.aura ? { reason: 'help', neighbours: t.n } : crop >= d.cost && CREEPS[foes[g].kind].fly === false && folk.filter(u => u.kind === kind).length < 3 ? { reason: 'harvest', bonus: d.harvest } : { neighbours: t.n }), Math.max(d.cost * 0.5, d.cost - crop * 0.5));
  }

  // ---------- Eine Reihe Palisaden ----------
  if (folk.length > 1) for (const g of gates) {
    const G = m.gates[g], from = ways[g].length; if (!mine(G.cell) && slot < m.gates.length) continue;
    for (const y of lanes(m, g)) for (const gap of ends(m, g, y)) {
      const cells: number[] = []; for (let x = G.rect[0]; x <= G.rect[2]; x++) { const c = x + y * W; if (x !== gap && !s.blocked[c] && !m.keep[c]) cells.push(c); } if (!cells.length || s.blocked[gap + y * W]) continue;
      const b = s.blocked.slice(); for (const c of cells) b[c] = 1; const d = flow(b, [m.exit]); if (m.gates.some(q => d[q.cell] > 1e8) || bridgeShut(m, b)) continue; const way = pathCells(b, m, g, d), longer = way.length - from; if (longer < 3) continue;
      if (s.creeps.some(c => !CREEPS[c.kind].fly && Math.abs(c.y - y) < 1.6)) continue;
      const add = foes.map(f => (f.gate === g && !CREEPS[f.kind].fly ? (f.have + f.need * 0.5) * (longer / from) : 0)), v = gain(add), order = gap - G.rect[0] < G.rect[2] - gap ? cells.reverse() : cells;      // zuerst weit weg von der Lücke
      offer({ act: 'row', kind: 'wall', cells: order, level: 1, cost: cells.length * UNITS.wall.cost }, v.sum, () => ({ ...reason(v.best, 'wall', cells[0], 0), longer }));
    }
  }
  if (best && (best as Advice).cost > me.gold && s.phase === 'build' && !me.ready && me.gold < 10) return { act: 'ready', kind: (best as Advice).kind, cells: [], level: 0, cost: 0, why: { ...(best as Advice).why, bonus: Math.floor(Math.max(0, s.timer) / 4) } };
  return best;
}

/** Zeilen, in denen Mauerreihen einer Bahn stehen: jede dritte, dazwischen läuft der Weg. */
function lanes(m: GameMap, g: number) { const G = m.gates[g], out: number[] = []; G.fields.forEach(([, r0, , r1], f) => { for (let d = 1; d <= r1 - r0 - (f ? 0 : 1); d += 3) out.push(G.side < 0 ? r0 + d : r1 - d); }); return out; }
const lines = (m: GameMap, gates: number[]) => new Set(gates.flatMap(g => lanes(m, g)));

/** Was in den nächsten Wellen kommt, je Tor. */
function scout(s: Sim, gates: number[]): Foe[] {
  const out: Foe[] = [], load = s.load, split = s.map.town ? Math.max(1, s.open.length) / load : 1;
  AHEAD.forEach((weight, k) => { const wave = s.wave + k, w = WAVES[wave - 1]; if (!w) return; for (const g of w.groups) {
    const n = Math.max(1, Math.round((load > 1 ? LANE_SWARM(g.n) : g.n) / split)), every = (g.gap * g.n) / n, c = CREEPS[g.kind], share = Math.min(1, c.lives * n / 12) + 0.15;
    for (const gate of gates) out.push({ gate, kind: g.kind, wave, n, every, gap: Math.max(0.12, every * c.speed), armor: c.armor ? c.armor + ARMOR_GROWTH * (wave - 1) : 0, need: n * s.creepHp(g.kind, wave) * (g.n / ((load > 1 ? LANE_SWARM(g.n) : g.n))), have: 0, weight: weight * share });
  } });
  return out;
}

/** Die Befehle, die einen Rat ausführen. */
export const orders = (a: Advice): Command[] => (a.act === 'ready' ? [{ k: 'ready' }] : a.act === 'up' ? [{ k: 'up', cell: a.cells[0] }] : a.cells.map(cell => ({ k: 'build', cell, kind: a.kind })));
