// Der Trainer: schaut sich die Lage an und rät zum nächsten sinnvollen Schritt.
// Er kennt keine Namen und keine festen Baupläne. Alles rechnet er aus `config.ts`, der Karte und dem, was schon steht.
// Ändern sich Preise, Werte, Wellen oder Völker, ändert sich sein Rat von selbst. Die Sätze dazu stehen in `client/coach.ts`.
import { Sim, flow, pathCells, bridgeShut, buffsAt, unitDamage, unitRange, helpRange, hops, wide, beyond, ultDamage, upgradeCost, colOf, rowOf } from './sim.ts';
import { EARLY_GOLD, UNITS, CREEPS, WAVES, RACES, W, H, MAX_LEVEL, UP_DMG, MELT, HARVEST, GROWTH, HOP, FREEZE, CURSE, BURN_TIME, ULT_TIME, LANE_SWARM, WAVE_GOLD, RISE } from './config.ts';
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
  spot: 'high' | 'wall' | 'free'; neighbours: number; bonus: number;
  longer: number;                                 // so viele Felder Weg kämen mit einer Reihe Palisaden dazu, gezählt in Reichweite der Figur
}
export interface Advice { act: 'build' | 'up' | 'row' | 'ready'; kind: UnitKind; cells: number[]; level: number; cost: number; why: Why;
  /** Nur beim Tipp zu Palisaden: `kind` und `cells` nennen die Figur, bei der sie etwas bringen. Die Reihe selbst baut man von Hand, `row` ist ein Beispiel für Bots und Tests. */
  row?: number[] }
/** So viele Wellen lang kommt nach einem Tipp zu Palisaden kein neuer. */
export const TIP_REST = 3;

/** Punkte unter den drei Flugbahnen eines Tors, etwa ein Feld auseinander. */
const skies = new Map<string, [number, number][]>();
export function skyway(m: GameMap, gate: number) {
  const key = m.id + ':' + gate; let l = skies.get(key); if (l) return l; const G = m.gates[gate], sx = colOf(G.cell), sy = rowOf(G.cell), my = G.side < 0 ? G.rect[3] : G.rect[1], ex = colOf(m.exit), ey = rowOf(m.exit), one = m.gates.length === 1, out: [number, number][] = [];
  const line = (x0: number, y0: number, x1: number, y1: number) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) out.push([x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]); };
  for (const o of [-2, 0, 2]) { line(sx + o, sy, sx + o, my); line(sx + o, my, ex + (one ? o : o * 0.4), ey); } l = out; skies.set(key, l); return l;
}

/** So weit schaut der Trainer voraus, und so wichtig ist ihm jede Welle. */
const AHEAD = [1, 0.7, 0.45, 0.25];
/** Eine Gruppe Gegner, die durch ein Tor kommt. `all` zählt sie über alle Tore, `gap` ist ihr Abstand in Feldern, `need` ihre Lebenspunkte zusammen, `have` der Schaden, den alle Leute an ihr machen. */
interface Foe { gate: number; kind: CreepKind; wave: number; n: number; all: number; gap: number; every: number; armor: number; need: number; have: number; weight: number }
type Spot = { cell: number; kind: FolkKind; level: number };

const near = (a: number, b: number, r: number) => (colOf(a) - colOf(b)) ** 2 + (rowOf(a) - rowOf(b)) ** 2 <= r * r + 1e-6;
/** Wie viele Felder eines Wegs in Reichweite liegen. */
function cover(way: number[], cell: number, r: number) { let n = 0; const x = cell % W, y = (cell / W) | 0, q = r * r + 1e-6; for (const c of way) { const dx = (c % W) - x, dy = ((c / W) | 0) - y; if (dx * dx + dy * dy <= q) n++; } return n; }
/** Dasselbe für die Flugbahnen. Die ändern sich nie, darum merkt sich der Trainer das Ergebnis. */
const seen = new Map<number, number>();
function coverSky(m: GameMap, gate: number, cell: number, r: number) { const key = ((m.id * 8 + gate) * W * H + cell) * 512 + Math.round(r * 20); let v = seen.get(key); if (v !== undefined) return v; let n = 0; const x = cell % W, y = (cell / W) | 0, q = r * r + 1e-6; for (const [a, b] of skyway(m, gate)) if ((a - x) ** 2 + (b - y) ** 2 <= q) n++; seen.set(key, (v = n / 3)); return v; }

const hit = (raw: number, armor: number) => raw * (1 - armor);
/** Anteil, den die Rüstung schluckt. Wer brennt, hat weniger davon. */
const armorOf = (k: UnitKind, f: Foe, melt = UNITS[k].race === 0 ? MELT : 0) => f.armor * (1 - UNITS[k].pierce) * (1 - melt);
/** Schaden, den eine Figur an einer Gruppe macht, bis sie vorbei ist. `len` ist die Strecke in Reichweite, `grow` ihr Zuwachs. */
function harm(k: UnitKind, lv: number, b: Aura, f: Foe, len: number, grow = 0): number {
  const d = UNITS[k], c = CREEPS[f.kind]; if (!len || !d.dmg || !(c.fly ? d.air : d.ground)) return 0;
  const time = len / c.speed + (f.n - 1) * f.every, room = (r: number) => 1 + Math.min(f.n - 1, (2 * r) / f.gap) * 0.7, w = wide(k, lv), n = Math.min(f.n, f.gap > HOP ? 1 : hops(k, lv, b));
  const many = d.line ? room(0.5 + Math.min(4, beyond(k, lv)) * 0.35) : d.cone ? room((unitRange(k, lv) * w) / 2) : d.nova ? room(unitRange(k, lv)) : d.splash ? room(d.splash * w) : d.chain ? (d.fall < 1 ? (1 - d.fall ** n) / (1 - d.fall) : n) + (d.bump ? room(d.bump) * 0.5 : 0) : 1;
  // Was das Volk dazugibt: Explosionen, Skelette, Eis, Wachstum
  const crowd = Math.min(f.n - 1, 2 / f.gap), own = c.fly ? 1 : d.race === 0 ? 1 + Math.min(0.6, crowd * (d.rank ? 0.1 : 0)) : d.race === 3 && f.n > 2 ? 1.4 : 1, ice = d.race === 2 ? 1 + 0.3 * (FREEZE.hits / Math.min(d.frost || FREEZE.hits, b.frost || 99) - 0.6) : 1, more = 1 + grow + GROWTH.step * 2 * (d.race === 1 ? Math.max(1, b.grow) * d.root : Math.max(0, b.grow - 1));
  const raw = unitDamage(k, lv) * (1 + b.dmg) * more * (1 + d.execute * 0.4) * (c.fly ? 1 + d.airBonus : 1) * (d.cone ? 1.3 : 1), top = lv >= MAX_LEVEL && (d.top === 'twin' || d.top === 'back' || d.top === 'cut') ? 1.6 : 1;
  const u = d.ult, extra = lv >= u.from ? (ultDamage(k, lv) * u.hits * (u.aim === 'path' || u.aim === 'scatter' ? 0.25 : 0.8) * room(u.radius) * (1 + b.charge)) / ULT_TIME : 0, one = hit(raw, armorOf(k, f)) * top * own * ice;
  const dps = (d.summon ? one * (RISE.hits[lv - 1] + 1) : one * many) / d.cd + d.burn * UP_DMG[lv - 1] * (1 + b.dmg) * many * Math.min(1, BURN_TIME / d.cd) * 0.5;
  return Math.min(1.5 * f.need, (dps + extra) * time);
}

/** Gold, das eine Welle samt Belohnung für alle Gegner bringt. */
const earns = (wave: number) => WAVE_GOLD(wave) + (WAVES[wave - 1]?.groups.reduce((a, g) => a + CREEPS[g.kind].gold * g.n, 0) ?? 0);
/** Kommen bald Fliegende und niemand trifft sie, muss das Geld dafür reichen. `spare` ist, was bis dahin sonst noch ausgegeben werden darf. */
export function skyWatch(s: Sim, slot: number): { kind: FolkKind; spare: number; now: boolean } | null {
  for (const u of s.units.values()) if (UNITS[u.kind].dmg && UNITS[u.kind].air && (u.owner === slot || s.map.gates.length === 1)) return null;
  const me = s.players[slot]; let come = me.gold;
  for (let w = s.wave; w < s.wave + AHEAD.length && w <= WAVES.length; w++) {
    if (WAVES[w - 1].groups.some(g => CREEPS[g.kind].fly)) { const kind = RACES[me.race].units.filter(k => UNITS[k].dmg && UNITS[k].air).sort((a, b) => UNITS[a].cost - UNITS[b].cost)[0]; return { kind, spare: come - UNITS[kind].cost, now: me.gold >= UNITS[kind].cost && w <= s.wave + 1 }; }
    if (w > s.wave || s.phase === 'build') come += earns(w); else come += WAVE_GOLD(w);
  }
  return null;
}

/** Der nächste sinnvolle Schritt für diese Person. `last` ist der vorige Rat: Er bleibt stehen, solange nichts deutlich besser ist. `hush` lässt den Tipp zu Palisaden weg. */
export function advise(s: Sim, slot: number, last: Advice | null = null, hush = false): Advice | null {
  const me = s.players[slot], m = s.map; if (!me || !s.running) return null;
  const isOn = (i: number) => !!s.players[i]?.online, mine = (c: number) => mayBuild(m, c, slot, isOn), units = [...s.units.values()], folk = units.filter(u => u.kind !== 'wall') as (typeof units[0] & Spot)[];
  // Wer eine eigene Bahn hat, baut dort seine Mauern. In der Stadt und ohne eigene Bahn zählen alle offenen Tore.
  const gates = !m.town && slot < m.gates.length ? [slot] : [...s.open, ...(s.nextDoor >= 0 ? [s.nextDoor] : [])], ways = s.routes;
  const foes = scout(s, slot); if (!foes.length) return null;
  const reachOf = (k: UnitKind, lv: number, b: Aura) => (UNITS[k].summon ? 1.5 : unitRange(k, lv) + b.reach);
  const walked = new Map<number, number>(), len = (f: Foe, cell: number, r: number) => { if (CREEPS[f.kind].fly) return coverSky(m, f.gate, cell, r); const key = (f.gate * W * H + cell) * 512 + Math.round(r * 20); let v = walked.get(key); if (v === undefined) walked.set(key, (v = cover(ways[f.gate], cell, r))); return v; };
  // Kommt dieselbe Gruppe durch mehrere Tore, kann jemand in der Mitte nicht auf alle zugleich schiessen: Der Schaden teilt sich auf.
  const does = (u: Spot & { grow?: number }, b: Aura) => { const r = reachOf(u.kind, u.level, b), far = foes.map(f => len(f, u.cell, r)); return foes.map((f, i) => (far[i] ? harm(u.kind, u.level, b, f, far[i], u.grow) / foes.filter((q, j) => far[j] && q.wave === f.wave && q.kind === f.kind).length : 0)); };
  const now = new Map(folk.map(u => [u.cell, does(u, buffsAt(u.cell, units, m))])); for (const v of now.values()) v.forEach((d, i) => (foes[i].have += d));

  const left = WAVES.length - s.wave, income = earns(s.wave), sky = skyWatch(s, slot);
  /** Nutzen: Wer schon genug Schaden abbekommt, zählt kaum noch. Darum rät der Trainer von selbst zu dem, was fehlt. */
  const gain = (add: number[]) => { let sum = 0, top = 0, best = 0; add.forEach((d, i) => { if (!d) return; const f = foes[i], v = f.weight * Math.log((f.have + d + f.need * 0.25) / (f.have + f.need * 0.25)); sum += v; if (v > top) { top = v; best = i; } }); return { sum, best }; };
  let best: Advice | null = null, bv = 0;
  const offer = (a: Omit<Advice, 'why'>, value: number, why: () => Why, price = a.cost) => {
    const wait = Math.max(0, a.cost - me.gold) / income, stay = last && last.act === a.act && last.kind === a.kind && last.cells[0] === a.cells[0] ? 1.3 : 1;
    const due = sky && a.act === 'build' && UNITS[a.kind].dmg && UNITS[a.kind].air;      // wer als Erste gegen Fliegende hilft, darf warten, und alles andere wartet auf sie
    if (wait > (due ? 3 : 1.6)) return; const v = (value / Math.max(3, price)) * stay * (sky && !due && a.cost > sky.spare ? 0.02 : due && sky.now ? 5 : 1) / (1 + wait * (due ? 0.6 : 1.5)); if (v > bv) { bv = v; best = { ...a, why: why() }; }
  };
  const reason = (i: number, k: UnitKind, cell: number, r: number, over: Partial<Why> = {}): Why => {
    const f = foes[i], c = CREEPS[f.kind], d = UNITS[k], spread = d.splash || d.chain || d.cone || d.nova || d.line;
    return { foe: f.kind, heads: f.all, wave: f.wave, answer: [...now.values()].filter(v => v[i] > 0).length, short: f.have < f.need, reach: Math.round(len(f, cell, r)), spot: m.high[cell] ? 'high' : s.units.has(cell) ? 'wall' : 'free', neighbours: 0, longer: 0, bonus: 0,
      reason: c.fly ? 'air' : f.n <= 3 && f.kind !== 'troll' ? 'boss' : c.armor && d.pierce >= 0.4 ? 'armor' : f.n >= 12 && spread ? 'swarm' : 'plain', ...over };
  };

  // ---------- Leute ausbauen ----------
  for (const u of folk) if (u.owner === slot && u.level < MAX_LEVEL) {
    const up = { ...u, level: u.level + 1 }, old = now.get(u.cell)!, cost = upgradeCost(u.kind, u.level);
    if (UNITS[u.kind].rank === 6) { const h = helps(up, u.level); offer({ act: 'up', kind: u.kind, cells: [u.cell], level: u.level + 1, cost }, gain(h.add).sum, () => reason(gain(h.add).best, u.kind, u.cell, 0, { reason: 'help', neighbours: h.n })); continue; }
    const b = buffsAt(u.cell, units, m), add = does(up, b).map((d, i) => d - old[i]), g = gain(add); offer({ act: 'up', kind: u.kind, cells: [u.cell], level: u.level + 1, cost }, g.sum, () => reason(g.best, u.kind, u.cell, reachOf(u.kind, up.level, b)));
  }
  /** Was jemand den Nachbarn und auf dem Weg rundherum bringt. `from` ist die Stufe, die schon wirkt. */
  function helps(h: Spot, from: number) {
    const a = UNITS[h.kind].help, add = foes.map(() => 0); let n = 0; if (!a) return { add, n }; const r = helpRange(h.kind, h.level), l = h.level - 1, give = a.reach || a.charge || a.frost || a.hop || a.grow, all = give ? [...units.filter(u => u.cell !== h.cell), h] : units;
    if (give || a.heat) for (const u of folk) if (u.cell !== h.cell && UNITS[u.kind].dmg && near(u.cell, h.cell, r)) { const old = now.get(u.cell)!, up = give ? does(u, buffsAt(u.cell, all, m)) : old.map(d => d * (UNITS[u.kind].race === 0 ? 1.25 : 1)); if (up.some((d, i) => d > old[i])) n++; up.forEach((d, i) => (add[i] += Math.max(0, d - old[i]))); }
    // Schmiede, Altar und Totengräber wirken auf dem Stück Weg, das in ihrem Umkreis liegt.
    if (a.melt || a.bones || a.rise || a.blast) for (const u of folk) {
      const d = UNITS[u.kind], R = reachOf(u.kind, u.level, buffsAt(u.cell, units, m)), old = now.get(u.cell)!; if (u.cell === h.cell || !d.dmg || !near(u.cell, h.cell, R + r)) continue; let on = false;
      foes.forEach((f, i) => {
        if (!old[i] || CREEPS[f.kind].fly) return; const both = shared(f, u.cell, R, h.cell, r); if (!both) return; let k = 0;
        if (a.melt && f.armor) { const raw = unitDamage(u.kind, u.level) * (1 + u.grow), was = from ? a.melt[from - 1] : MELT; k += folk.some(q => UNITS[q.kind].burn) ? hit(raw, armorOf(u.kind, f, a.melt[l])) / hit(raw, armorOf(u.kind, f, was)) - 1 : 0; }
        if (d.race === 3 && f.n > 2) { if (a.bones) k += (a.bones[l] - (from ? a.bones[from - 1] : 0)) * 0.2; if (a.rise) k += from ? (a.rise[from - 1] - a.rise[l]) * 0.25 : folk.some(q => q.kind === h.kind && near(q.cell, h.cell, r)) ? 0 : 0.12; }
        if (a.blast && !from && d.race === 0 && f.n > 6) k += 0.15; if (k > 0) { on = true; add[i] += old[i] * k * both; }
      });
      if (on) n++;
    }
    return { add, n };
  }
  /** Welcher Anteil des Wegs vor einer Figur auch im Umkreis einer anderen liegt. */
  function shared(f: Foe, a: number, ra: number, b: number, rb: number) { let n = 0, both = 0; for (const c of ways[f.gate]) if (near(c, a, ra)) { n++; if (near(c, b, rb)) both++; } return n ? both / n : 0; }

  // ---------- Neue Leute ----------
  const onWay = new Set(gates.flatMap(g => ways[g])), rows = lines(m, gates), free: number[] = [];
  for (let c = 0; c < W * H; c++) { const t = s.units.get(c); if ((t ? t.kind === 'wall' : m.high[c] || (!m.base[c] && !m.keep[c] && !onWay.has(c))) && mine(c)) free.push(c); }
  const spots = free.map(cell => ({ cell, b: buffsAt(cell, units, m), tidy: m.high[cell] || s.units.has(cell) || rows.has(rowOf(cell)) || !gates.some(g => m.zone[cell] === g) ? 1 : 0.8 }));     // zwischen den Mauerreihen stehen Leute im Weg
  const thin: { f: Foe; fly: boolean; miss: number }[] = []; for (const f of foes) { const fly = CREEPS[f.kind].fly, v = f.weight / (f.have / f.need + 0.25) / CREEPS[f.kind].speed, old = thin.find(q => q.f.gate === f.gate && q.fly === fly); if (old) old.miss += v; else thin.push({ f, fly, miss: v }); }
  for (const kind of RACES[me.race].units) {
    const d = UNITS[kind]; if (s.allowed(slot, kind) || d.cost - me.gold > income * (sky && d.air ? 3 : 1.6)) continue; const top: { v: number; cell: number; add: number[]; b: Aura; n: number }[] = [];
    // Zuerst grob: Wo liegt viel Weg in Reichweite, auf dem noch Schaden fehlt? Nur die besten Plätze rechnet der Trainer genau durch.
    const some = d.rank === 6 || spots.length <= 40 ? spots : spots.map(q => { const r = reachOf(kind, 1, q.b); let v = 0; for (const p of thin) if (p.fly ? d.air : d.ground) v += p.miss * len(p.f, q.cell, r); return { q, v: v * q.tidy * (1 + q.b.dmg) }; }).sort((a, b) => b.v - a.v).slice(0, 40).map(x => x.q);
    for (const { cell, b, tidy } of some) {
      const h = helps({ cell, kind, level: 1 }, 0), own = d.rank === 6 ? foes.map(() => 0) : does({ cell, kind, level: 1 }, b), slow = d.slow || d.curse ? foes.map((f, i) => own[i] && (f.have * (d.slow * 2 || CURSE) * len(f, cell, reachOf(kind, 1, b))) / Math.max(1, ways[f.gate].length)) : null;
      const add = own.map((v, i) => v + h.add[i] + (slow ? slow[i] : 0)); top.push({ v: gain(add).sum * tidy, cell, add, b, n: h.n });
    }
    top.sort((a, b) => b.v - a.v); const t = top.slice(0, 6).find(q => q.v > 0 && !s.canBuild(q.cell, kind)); if (!t) continue;
    let crop = 0; if (d.harvest) for (let i = 0; i < left + 1; i++) crop += Math.min(HARVEST.max, d.harvest + HARVEST.more * i); const g = gain(t.add).best;       // wer Ernte bringt, zahlt einen Teil des Preises zurück
    // Der Trainer rät zur Mischung: Ab dem vierten vom Gleichen zählt der Nutzen immer weniger, dafür lohnt sich der Ausbau.
    offer({ act: 'build', kind, cells: [t.cell], level: 1, cost: d.cost }, t.v * 0.5 ** Math.max(0, folk.filter(u => u.kind === kind).length - 2), () => reason(g, kind, t.cell, reachOf(kind, 1, t.b), d.rank === 6 ? { reason: 'help', neighbours: t.n } : crop >= d.cost && CREEPS[foes[g].kind].fly === false && folk.filter(u => u.kind === kind).length < 3 ? { reason: 'harvest', bonus: d.harvest } : { neighbours: t.n }), Math.max(d.cost * 0.5, d.cost - crop * 0.5));
  }

  // ---------- Tipp zu Palisaden ----------
  // Ein Umweg nützt nur, wo schon jemand steht. Darum zählt nicht, wie lang der Weg wird, sondern was die eigenen Leute dadurch mehr treffen.
  if (!hush && folk.length > 1) for (const g of gates) {
    const G = m.gates[g]; if (!mine(G.cell) && slot < m.gates.length) continue;
    const near = folk.filter(u => UNITS[u.kind].dmg && UNITS[u.kind].ground).map(u => { const b = buffsAt(u.cell, units, m), r = reachOf(u.kind, u.level, b); return { u, b, r, n: cover(ways[g], u.cell, r) }; });
    for (const y of lanes(m, g)) for (const gap of ends(m, g, y)) {
      const cells: number[] = []; for (let x = G.rect[0]; x <= G.rect[2]; x++) { const c = x + y * W; if (x !== gap && !s.blocked[c] && !m.keep[c]) cells.push(c); } if (!cells.length || s.blocked[gap + y * W]) continue;
      if (s.creeps.some(c => !CREEPS[c.kind].fly && Math.abs(c.y - y) < 1.6)) continue;
      const b = s.blocked.slice(); for (const c of cells) b[c] = 1; const d = flow(b, [m.exit]); if (m.gates.some(q => d[q.cell] > 1e8) || bridgeShut(m, b)) continue;
      const way = pathCells(b, m, g, d), add = foes.map(() => 0); let star: typeof near[0] | null = null, top = 0, n = 0;
      for (const q of near) { const more = cover(way, q.u.cell, q.r) - q.n; if (more > 1) n++; if (q.u.owner === slot && more > top) { top = more; star = q; } if (more) foes.forEach((f, i) => { if (f.gate === g && !CREEPS[f.kind].fly) add[i] += harm(q.u.kind, q.u.level, q.b, f, q.n + more, q.u.grow) - now.get(q.u.cell)![i]; }); }
      if (!star || top < 3) continue; const v = gain(add), at = star, order = gap - G.rect[0] < G.rect[2] - gap ? cells.reverse() : cells;      // zuerst weit weg von der Lücke
      offer({ act: 'row', kind: at.u.kind, cells: [at.u.cell], level: at.u.level, cost: cells.length * UNITS.wall.cost, row: order }, v.sum, () => ({ ...reason(v.best, at.u.kind, at.u.cell, at.r), reach: at.n, longer: top, neighbours: n }));
    }
  }
  if (best && (best as Advice).cost > me.gold && s.phase === 'build' && !me.ready && me.gold < 10) return { act: 'ready', kind: (best as Advice).kind, cells: [], level: 0, cost: 0, why: { ...(best as Advice).why, bonus: Math.floor(Math.max(0, s.timer) / EARLY_GOLD) } };
  return best;
}

/** Zeilen, in denen Mauerreihen einer Bahn stehen: jede dritte, dazwischen läuft der Weg. */
function lanes(m: GameMap, g: number) { const G = m.gates[g], out: number[] = []; G.fields.forEach(([, r0, , r1], f) => { for (let d = 1; d <= r1 - r0 - (f ? 0 : 1); d += 3) out.push(G.side < 0 ? r0 + d : r1 - d); }); return out; }
const lines = (m: GameMap, gates: number[]) => new Set(gates.flatMap(g => lanes(m, g)));

/** Was in den nächsten Wellen kommt, je Tor. Auf der Lichtung zählen alle Bahnen der eigenen Seite, denn sie treffen sich im gemeinsamen Feld. In der Stadt gehen unterwegs weitere Tore auf, und die eigenen bekommen mehr ab. */
function scout(s: Sim, slot: number): Foe[] {
  const out: Foe[] = [], load = s.load, lane = !s.map.town && slot < s.map.gates.length;
  AHEAD.forEach((weight, k) => { const wave = s.wave + k, w = WAVES[wave - 1]; if (!w) return; const turn = s.turns(wave); for (const g of w.groups) {
    const heads = load > 1 ? LANE_SWARM(g.n) : g.n, c = CREEPS[g.kind];
    for (const gate of lane ? turn.filter(q => s.map.gates[q].side === s.map.gates[slot].side) : new Set(turn)) {
      const n = Math.max(1, Math.round((heads * load * (lane ? 1 : turn.filter(t => t === gate).length)) / (lane ? load : turn.length))), every = (g.gap * g.n) / n, share = Math.min(1, c.lives * n / 12) + 0.15;
      out.push({ gate, kind: g.kind, wave, n, all: lane ? n : heads * load, every, gap: Math.max(0.12, every * c.speed), armor: c.armor, need: n * s.creepHp(g.kind, wave) * (g.n / heads), have: 0, weight: weight * share });
    }
  } });
  return out;
}

/** Die Befehle, die einen Rat ausführen. */
export const orders = (a: Advice): Command[] => (a.act === 'ready' ? [{ k: 'ready', on: 1 }] : a.act === 'up' ? [{ k: 'up', cell: a.cells[0] }] : a.act === 'row' ? a.row!.map(cell => ({ k: 'build', cell, kind: 'wall' })) : [{ k: 'build', cell: a.cells[0], kind: a.kind }]);
