// Die Spielregeln. Keine Grafik, kein Netzwerk, kein Zufall: dieselbe Datei läuft
// auf dem Cloudflare-Server, im Browser (Einzelspiel) und in den Balance-Bots.
import {
  W, H, TICK, SPEEDS, MAX_PLAYERS, START_LIVES, START_GOLD, SELL_RATE, FIRST_BREAK, BREAK, HURRY, EARLY_GOLD,
  UNITS, UNIT_KINDS, RACES, CREEPS, CREEP_KINDS, WAVES, HP_GROWTH, EARLY, LANE_HP, TOWN_HP, TOWN_EVERY, TOWN_PAY, LANE_SWARM, WAVE_GOLD, DIFFICULTY,
  MAX_LEVEL, UP_COST, UP_DMG, UP_RANGE, UP_RING, KING_CAP, KING_RING, HIGH, MUD, SHOVE, ULT_TIME, ULT_WAIT, BURN_TIME,
  BLAST, MELT, HOT, HEAT, COALS, TRAIL, GROWTH, HARVEST, GIANT, HOP, BURST, FREEZE, QUAKE, RIDGE, CURSE, RISE,
} from './config.ts';
import { MAPS, TOWN, laterGates, mayBuild } from './maps.ts';
import type { GameMap } from './maps.ts';
import type { UnitKind, CreepKind, Difficulty, UnitDef, Aura, Help } from './config.ts';

export type Phase = 'lobby' | 'build' | 'wave' | 'won' | 'lost';

export interface Player { slot: number; name: string; gold: number; ready: boolean; /** Auto-Start: nach jeder Welle gleich bereit. */ auto: boolean; online: boolean; dmg: number; kills: number; race: number; souls: number; over: number; log: Log }
/** Was eine Person in der Partie getan hat, für die Auswertung am Schluss. */
export interface Log { spent: number; given: number; got: number; folk: number; walls: number; ups: number; ults: number; over: number; best: Hero | null; ranks: number[] }
export interface Hero { kind: UnitKind; who: number; level: number; dmg: number }
const blank = (): Log => ({ spent: 0, given: 0, got: 0, folk: 0, walls: 0, ups: 0, ults: 0, over: 0, best: null, ranks: [0, 0, 0, 0, 0, 0, 0] });
/** `energy` läuft von 0 bis 1; `full` zählt die Sekunden, seit die Spezialattacke bereit ist. */
export interface Unit { cell: number; kind: UnitKind; level: number; owner: number; cd: number; spent: number; born: number; dmg: number; onWall: boolean; energy: number; full: number; want: boolean; buff: Aura; who: number;
  n: number; grow: number; hot: number; idle: number; heat: number; heatT: number }   // n: Angriffe bisher; grow: Zuwachs des Dornhains; hot, idle: Flammenrohr; heat: Tempo vom Vulkankönig
export interface Creep {
  id: number; kind: CreepKind; x: number; y: number; tx: number; ty: number; leg: number;             // leg: 1 heisst, wer fliegt, folgt noch der Bahn
  hp: number; max: number; armor: number; slow: number; slowT: number; gate: number; out: boolean; gold: number;   // out: ist aus seiner Bahn herausgekommen
  stunT: number; burn: number; burnT: number; burner: Unit | null; frost: number; iceT: number; steady: number; hexT: number;
}
/** Was am Boden liegen bleibt: Kohle, Feuerspur, Eisgrat. */
interface Patch { x: number; y: number; r: number; until: number; left: number; burn: number; slow: number; unit: Unit; hit: Set<number> }
const NEW = { n: 0, grow: 0, hot: 0, idle: 0, heat: 0, heatT: 0 };
/** Skelett des Schattenhofs, läuft den Gegnern entgegen. */
export interface Minion { id: number; x: number; y: number; tx: number; ty: number; dmg: number; hits: number; cd: number; unit: Unit }
interface Hit { at: number; target: number; x: number; y: number; unit: Unit; n: number; power: number }
interface Blow { at: number; i: number; unit: Unit; level: number; pts: number[] }
export interface Cast { seq: number; cell: number; kind: number; level: number; tick: number; pts: number[] }
export interface Shot { seq: number; from: number; to: number; kind: number; tick: number }

export type Command =
  | { k: 'build'; cell: number; kind: UnitKind }
  | { k: 'up'; cell: number }
  | { k: 'sell'; cell: number }
  | { k: 'move'; cell: number; to: number }
  | { k: 'ult'; cell?: number }
  | { k: 'race'; r: number }
  | { k: 'ready'; on?: number }
  | { k: 'auto'; on: number }
  | { k: 'gift'; to: number; n: number }
  | { k: 'ping'; cell: number }
  | { k: 'map'; m: number }
  | { k: 'speed'; n: number }
  | { k: 'start'; diff: Difficulty }
  | { k: 'again' };

/** Was nur darf, wer den Raum eröffnet hat. Steht 'speed' nicht mehr hier, stellen alle das Tempo um. */
export const HOST_ONLY: ReadonlySet<unknown> = new Set<Command['k']>(['start', 'again', 'map', 'speed']);

export const colOf = (c: number) => c % W;
export const rowOf = (c: number) => Math.floor(c / W);
const FAR = 1e9;

/** Nachbarn jedes Feldes: Ziel, die zwei Felder an der Ecke, Länge des Schritts. */
const NEAR = Array.from({ length: W * H }, (_, c) => { const x = c % W, y = (c / W) | 0, out: number[] = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W || ny >= H) continue; out.push(nx + ny * W, x + ny * W, nx + y * W, dx && dy ? 1.4142 : 1); } return out; });
let queue = new Int32Array(W * H * 8), fresh = new Int32Array(W * H * 8);
/** Abstand jedes freien Feldes zum nächsten Ziel. Diagonal nur, wenn beide Nachbarn frei sind. */
export function flow(blocked: Uint8Array, goals: readonly number[]): Float32Array {
  const d = new Float32Array(W * H).fill(FAR); let n = 0; for (const g of goals) { d[g] = 0; queue[n++] = g; }
  while (n) {
    let k = 0;
    for (let i = 0; i < n; i++) {
      const c = queue[i], near = NEAR[c], dc = d[c];
      for (let j = 0; j < near.length; j += 4) { const q = near[j]; if (blocked[q]) continue; const s = near[j + 3], nd = dc + s; if (nd >= d[q] - 1e-4 || (s > 1 && (blocked[near[j + 1]] || blocked[near[j + 2]]))) continue; d[q] = nd; if (k < fresh.length) fresh[k++] = q; }
    }
    [queue, fresh] = [fresh, queue]; n = k;
  }
  return d;
}

/** Nächste Zelle auf dem Weg zum Brunnen. `bias` verteilt Gegner auf gleich lange Wege. */
export function nextCell(c: number, d: Float32Array, blocked: Uint8Array, bias = 0): number {
  const x = c % W, y = (c / W) | 0;
  let best = c, bd = d[c];
  for (let i = 0; i < 8; i++) {
    const [dx, dy] = DIRS[bias & 1 ? 7 - i : i];
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    const n = nx + ny * W;
    if (blocked[n]) continue;
    if (dx && dy && (blocked[x + ny * W] || blocked[nx + y * W])) continue;
    const step = d[n] + (dx && dy ? 1.4142 : 1);
    if (step < d[c] + 1e-3 && d[n] < bd - 1e-4) { bd = d[n]; best = n; }
  }
  return best;
}
const DIRS = [[0, 1], [-1, 0], [1, 0], [0, -1], [-1, 1], [1, 1], [-1, -1], [1, -1]];

/** Der ganze Weg von einem Tor zum Brunnen, für Vorschau und Bots. */
export function pathCells(blocked: Uint8Array, m: GameMap, gate = 0, d = flow(blocked, [m.exit])): number[] {
  let c = m.gates[gate].cell; if (d[c] >= FAR) return []; const out = [c];
  while (c !== m.exit && out.length < W * H) { const n = nextCell(c, d, blocked); if (n === c) break; c = n; out.push(c); }
  return out;
}

/** Führen zwei Brücken zur Mitte, muss jede Seite über ihre eigene hineinkommen. Sonst liesse sich ein Stadttor einfach zumauern. */
export function bridgeShut(m: GameMap, blocked: Uint8Array): boolean {
  if (m.sides.length < 2) return false;
  return m.sides.some((side, i) => { const b = blocked.slice(); m.bridges.forEach(([c0, r0, c1, r1], k) => { if (k !== i) for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) b[c + r * W] = 1; }); const d = flow(b, [m.exit]); return m.gates.some(g => g.side === side && d[g.cell] >= FAR); });
}

export const unitCost = (kind: UnitKind) => UNITS[kind].cost;
export const upgradeCost = (kind: UnitKind, level: number) =>
  kind === 'wall' || level >= MAX_LEVEL ? 0 : Math.round(UNITS[kind].cost * UP_COST[level]);
export const unitDamage = (kind: UnitKind, level: number) => UNITS[kind].dmg * UP_DMG[level - 1];
export const unitRange = (kind: UnitKind, level: number) => UNITS[kind].range + (UNITS[kind].range ? (UNITS[kind].rank === 6 ? UP_RING : UP_RANGE)[level - 1] : 0);
/** Umkreis, in dem jemand den Nachbarn hilft. Bei allen ausser Königen ist es die Reichweite. */
export const helpRange = (kind: UnitKind, level: number) => (UNITS[kind].rank === 5 ? KING_RING + UP_RING[level - 1] : unitRange(kind, level));
/** So viele Gegner trifft ein Schlag nacheinander, so gross ist seine Fläche. */
export const hops = (kind: UnitKind, level: number, b: Aura = NO_AURA) => (UNITS[kind].chain ? UNITS[kind].chain + level - 1 + b.hop : 0);
export const wide = (kind: UnitKind, level: number) => (level > 1 ? UNITS[kind].wider : 1);
/** So weit hinter der Reichweite durchbohrt ein Angriff noch. */
export const beyond = (kind: UnitKind, level: number) => UNITS[kind].line * (level >= MAX_LEVEL && UNITS[kind].top === 'skid' ? 2 : 1);
const top = (u: { kind: UnitKind; level: number }, t: UnitDef['top']) => u.level >= MAX_LEVEL && UNITS[u.kind].top === t;

/** Schaden eines Treffers der Spezialattacke. */
export const ultDamage = (kind: UnitKind, level: number) => UNITS[kind].ult.dmg * UP_DMG[level - 1];

/** Eine Figur aus der Anzeige, so weit ergänzt, dass die Regeln damit rechnen können. */
export const asUnit = (u: UnitView): Unit => ({ ...u, cd: 0, spent: 0, born: 0, dmg: 0, onWall: false, full: 0, want: false, buff: NO_AURA, ...NEW, grow: u.grown * GROWTH.step });
export const NO_AURA: Aura = { dmg: 0, reach: 0, charge: 0, frost: 0, hop: 0, grow: 0, full: 0 };
const near2 = (a: number, b: number) => (colOf(a) - colOf(b)) ** 2 + (rowOf(a) - rowOf(b)) ** 2;
/** Was auf einem Feld wirkt: von jeder Hilfe die stärkste, dazu der Fels. */
export function buffsAt(cell: number, units: Iterable<{ cell: number; kind: UnitKind; level: number }>, m?: GameMap): Aura {
  let out: Aura = NO_AURA; if (m?.high[cell]) out = { ...out, dmg: HIGH.dmg, reach: HIGH.reach }; const high = out.reach; let reach = 0;
  for (const u of units) {
    const h = UNITS[u.kind].help; if (!h || u.cell === cell || !(h.reach || h.charge || h.frost || h.hop || h.grow) || near2(u.cell, cell) > helpRange(u.kind, u.level) ** 2 + 1e-6) continue;
    const l = u.level - 1; if (out === NO_AURA) out = { ...out }; if (h.reach) reach = Math.max(reach, h.reach[l]); if (h.charge) out.charge = Math.max(out.charge, h.charge[l]); if (h.frost) out.frost = Math.min(out.frost || 99, h.frost[l]);
    if (h.hop) out.hop = Math.max(out.hop, h.hop[l]); if (h.grow) out.grow = Math.max(out.grow, h.grow[l]); if (h.full) out.full = Math.max(out.full, h.full[l]);
  }
  if (reach) out.reach = high + reach; return out;
}

export type Refusal = '' | 'gold' | 'occupied' | 'path' | 'bridge' | 'creep' | 'phase' | 'king' | 'race' | 'zone';

export class Sim {
  phase: Phase = 'lobby';
  wave = 0;                       // laufende oder nächste Welle, ab 1
  timer = 0;
  lives = START_LIVES[0];
  map: GameMap = MAPS[1];
  site = 0;                        // Wahl in der Wartehalle: 0 die Lichtung, 1 Winterthur
  diff: Difficulty = 1;
  tick = 0;
  players: Player[] = [];
  units = new Map<number, Unit>();
  creeps: Creep[] = [];
  blocked = new Uint8Array(W * H);
  dist!: Float32Array;             // Abstand zur Quelle
  shots: Shot[] = [];
  shotSeq = 0;
  minions: Minion[] = [];
  private bony = false;           // gerade schlägt ein Skelett zu: Wer daran stirbt, zählt nur zum Teil als Nachschub
  back!: Float32Array;            // Abstand zum nächsten Tor, für die Skelette
  open: number[] = [0];           // Tore, aus denen in dieser Welle jemand kommt
  casts: Cast[] = [];
  castSeq = 0;
  pings: { slot: number; cell: number; tick: number }[] = [];
  buildVersion = 0;
  leaks: number[] = [];
  pace = 1;                        // gewähltes Tempo, eines aus SPEEDS
  private due = 0;                 // Zeit, die noch nicht für einen ganzen Schritt reicht
  private hits: Hit[] = [];
  private blows: Blow[] = [];
  private bangs: { x: number; y: number; dmg: number; unit: Unit; fly: boolean }[] = [];
  private patches: Patch[] = [];
  private helpers: Unit[] = [];     // alle, die etwas um sich herum bewirken
  private queue: { at: number; kind: CreepKind; gate: number; gold: number }[] = [];
  private pot = 0;                // Bruchteile des Kopfgelds, bis ein ganzes Goldstück daraus wird
  private ways: { v: number; r: number[][] } = { v: -1, r: [] };
  private waveTime = 0;
  private cut = 0;                // so viele Sekunden dieser Baupause fielen weg, weil die Mehrheit bereit war
  private nextId = 1;
  private breakNo = 0;

  constructor() { this.lay(1); }
  /** Legt die Karte für so viele Personen aus. */
  lay(n: number) { this.map = MAPS[Math.max(1, Math.min(MAPS.length - 1, n))]; this.blocked = this.map.base.slice(); this.units = new Map(); this.open = this.map.gates.map((_, i) => i); this.reflow(); this.lives = START_LIVES[(this.map.town ? Math.max(1, Math.min(MAX_PLAYERS, this.players.length)) : this.map.gates.length) - 1]; }
  private reflow() { this.dist = flow(this.blocked, [this.map.exit]); this.back = flow(this.blocked, this.open.map(i => this.map.gates[i].cell)); this.buildVersion++; }
  /** Die Wege aller Tore, neu berechnet nach jedem Umbau. */
  get routes(): number[][] { if (this.ways.v !== this.buildVersion) this.ways = { v: this.buildVersion, r: this.map.gates.map((_, i) => pathCells(this.blocked, this.map, i, this.dist)) }; return this.ways.r; }
  private isOn(slot: number) { return !!this.players[slot]?.online; }

  // ---------- Spieler ----------
  join(name: string): Player | null {
    const gone = this.players.find(p => !p.online && p.name === name);
    if (gone) { gone.online = true; return gone; }
    if (this.players.length >= MAX_PLAYERS) return null;
    const p: Player = { slot: this.players.length, name, gold: START_GOLD, ready: false, auto: false, online: true, dmg: 0, kills: 0, race: this.freeRace(), souls: 0, over: 0, log: blank() };
    if (this.phase === 'build' || this.phase === 'wave') p.gold += Math.round(60 * (this.wave - 1));
    this.players.push(p);
    return p;
  }
  /** Das Volk, das am seltensten vorkommt. */
  private freeRace() { const n = RACES.map((_, r) => this.players.filter(p => p.race === r).length); return n.indexOf(Math.min(...n)); }
  kings(slot: number) { let n = 0; for (const u of this.units.values()) if (u.owner === slot && UNITS[u.kind].rank === 5) n++; return n; }
  /** So viele vom Gleichen hat diese Person schon aufgestellt. */
  count(slot: number, kind: UnitKind) { let n = 0; for (const u of this.units.values()) if (u.owner === slot && u.kind === kind) n++; return n; }
  leave(slot: number) {
    const p = this.players[slot];
    if (!p) return;
    if (this.phase === 'lobby') { this.players.splice(slot, 1); this.players.forEach((q, i) => (q.slot = i)); }
    else p.online = false;
  }
  get online() { return this.players.filter(p => p.online).length; }

  // ---------- Befehle ----------
  command(slot: number, c: Command): Refusal {
    const p = this.players[slot];
    if (!p) return 'phase';
    // Befehle kommen aus fremden Browsern: Zahlen müssen ganze Zahlen sein, Einheiten müssen existieren.
    for (const [k, v] of Object.entries(c)) if (k === 'kind' ? !Object.hasOwn(UNITS, String(v)) : k !== 'k' && !Number.isInteger(v)) return 'phase';
    switch (c.k) {
      case 'map': if (this.phase === 'lobby') this.site = c.m === 1 ? 1 : 0; return '';
      case 'speed': if (this.running && SPEEDS.includes(c.n)) this.pace = c.n; return '';
      case 'start': if (this.phase === 'lobby') { this.diff = c.diff === 0 || c.diff === 2 ? c.diff : 1; this.begin(); } return '';
      case 'again': if (this.phase === 'won' || this.phase === 'lost') this.reset(); return '';
      // `on` sagt, was gemeint ist, sonst hebt sich ein Doppelklick auf. Während der Welle gibt es nichts zu starten.
      case 'ready': if (this.phase === 'build') p.ready = c.on === undefined ? !p.ready : !!c.on; return '';
      // Einschalten gilt ab der nächsten Pause, damit niemand aus Versehen die laufende beendet. Ausschalten gilt sofort.
      case 'auto': if (!this.running || (c.on !== 0 && c.on !== 1)) return ''; p.auto = c.on === 1; if (!p.auto) p.ready = false; return '';
      case 'ping':
        if (valid(c.cell)) { this.pings = this.pings.filter(q => this.tick - q.tick < 60 && q.slot !== slot); this.pings.push({ slot, cell: c.cell, tick: this.tick }); }
        return '';
      case 'gift': {
        const q = this.players[c.to];
        if (!q || q === p || !(c.n > 0) || p.gold < c.n || !this.running) return 'gold';
        p.gold -= c.n; q.gold += c.n; p.log.given += c.n; q.log.got += c.n; return '';
      }
      case 'build': return this.build(p, c.cell, c.kind);
      case 'up': return this.upgrade(p, c.cell);
      case 'sell': return this.sell(p, c.cell);
      case 'move': return this.move(p, c.cell, c.to);
      case 'race': if (this.phase === 'lobby' && RACES[c.r]) p.race = c.r; return '';
      case 'ult': for (const u of this.units.values()) if (u.owner === slot && u.energy >= 1 && (c.cell === undefined || c.cell === u.cell)) u.want = true; return '';
    }
    return 'phase';
  }
  get running() { return this.phase === 'build' || this.phase === 'wave'; }

  canBuild(cell: number, kind: UnitKind, gold = Infinity): Refusal {
    if (!this.running) return 'phase';
    if (!valid(cell) || !UNITS[kind]) return 'occupied';
    const t = this.units.get(cell);
    if (t) {
      if (t.kind !== 'wall' || kind === 'wall') return 'occupied';
      return gold < UNITS[kind].cost ? 'gold' : '';
    }
    // Auf einen Felsvorsprung kommt kein Gegner, dort versperrt niemand den Weg. Palisaden haben da nichts verloren.
    if (this.map.high[cell]) return kind === 'wall' ? 'occupied' : gold < UNITS[kind].cost ? 'gold' : '';
    if (this.map.keep[cell] || this.blocked[cell]) return 'occupied';
    if (gold < UNITS[kind].cost) return 'gold';
    for (const c of this.creeps) {
      if (CREEPS[c.kind].fly) continue;
      if (cellAt(c.x, c.y) === cell || c.tx + c.ty * W === cell) return 'creep';
    }
    this.blocked[cell] = 1;
    const d = flow(this.blocked, [this.map.exit]), shut = bridgeShut(this.map, this.blocked);
    this.blocked[cell] = 0;
    for (const g of this.map.gates) if (d[g.cell] >= FAR) return 'path'; if (shut) return 'bridge';
    for (const c of this.creeps) if (!CREEPS[c.kind].fly && c.tx >= 0 && c.ty >= 0 && c.ty < H && d[c.tx + c.ty * W] >= FAR) return 'path';
    return '';
  }
  /** Regeln, die nur für diese Person gelten: eigene Bahn, eigenes Volk, ein König. */
  allowed(slot: number, kind: UnitKind, cell = -1): Refusal {
    if (cell >= 0 && !mayBuild(this.map, cell, slot, q => this.isOn(q))) return 'zone';
    if (kind === 'wall') return '';
    if (UNITS[kind]?.race !== this.players[slot]?.race) return 'race';
    return UNITS[kind].rank === 5 && this.kings(slot) >= KING_CAP ? 'king' : '';
  }
  private build(p: Player, cell: number, kind: UnitKind): Refusal {
    const no = this.canBuild(cell, kind, p.gold) || this.allowed(p.slot, kind, cell);
    if (no) return no;
    const old = this.units.get(cell);
    const cost = UNITS[kind].cost;
    p.gold -= cost; p.log.spent += cost; if (kind === 'wall') p.log.walls++; else p.log.folk++;
    this.units.set(cell, { cell, kind, level: 1, owner: p.slot, cd: 0.3, spent: cost, born: this.breakNo, dmg: 0, onWall: !!old, energy: 0, full: 0, want: false, buff: NO_AURA, who: this.nextId++ % 8, ...NEW });
    this.rewire(cell, 1);
    return '';
  }
  private rewire(cell: number, blocked: 0 | 1) { if (this.map.high[cell]) { this.buildVersion++; this.crown(); return; } this.blocked[cell] = blocked; if (blocked) this.minions = this.minions.filter(m => m.tx + m.ty * W !== cell); this.reflow(); this.crown(); }
  /** Merkt sich, wer von Häusern und Königen verstärkt wird. */
  private crown() { this.helpers = [...this.units.values()].filter(u => UNITS[u.kind].help); for (const u of this.units.values()) if (u.kind !== 'wall') u.buff = buffsAt(u.cell, this.helpers, this.map); }
  /** Die stärkste Hilfe einer Art an einem Ort. `least` heisst: Der kleinste Wert ist der stärkste. */
  private help(k: keyof Help, x: number, y: number, none: number, least = false) { let v = none; for (const u of this.helpers) { const h = UNITS[u.kind].help![k]; if (h && (u.cell % W - x) ** 2 + (((u.cell / W) | 0) - y) ** 2 <= helpRange(u.kind, u.level) ** 2 + 1e-6) v = least ? Math.min(v, h[u.level - 1]) : Math.max(v, h[u.level - 1]); } return v; }
  /** Der Platz wird frei. Stand jemand auf einer Palisade, bleibt sie stehen. */
  private vacate(u: Unit) {
    this.units.delete(u.cell);
    if (u.onWall) { this.units.set(u.cell, { ...u, kind: 'wall', level: 1, spent: UNITS.wall.cost, born: 0, dmg: 0, onWall: false, energy: 0, full: 0, want: false, buff: NO_AURA, ...NEW }); this.buildVersion++; this.crown(); }
    else this.rewire(u.cell, 0);
  }
  /** In der Baupause dürfen alle gratis umziehen. */
  private move(p: Player, from: number, to: number): Refusal {
    const u = this.units.get(from);
    if (this.phase !== 'build') return 'phase';
    if (!u || u.kind === 'wall' || u.owner !== p.slot || from === to) return 'occupied';
    const before = new Map(this.units); this.vacate(u);
    const no = this.canBuild(to, u.kind) || (mayBuild(this.map, to, p.slot, q => this.isOn(q)) ? '' : 'zone');
    if (no) { this.units = before; this.rewire(from, 1); return no; }
    const under = this.units.get(to);
    this.units.set(to, { ...u, cell: to, onWall: !!under });
    this.rewire(to, 1);
    return '';
  }
  private upgrade(p: Player, cell: number): Refusal {
    const t = this.units.get(cell);
    if (!this.running || !t || t.kind === 'wall' || t.level >= MAX_LEVEL) return 'occupied';
    const cost = upgradeCost(t.kind, t.level);
    if (p.gold < cost) return 'gold';
    p.gold -= cost; p.log.spent += cost; p.log.ups++; t.spent += cost; t.level++;
    this.buildVersion++; this.crown();
    return '';
  }
  /** In dieser Baupause aufgestellt: Der Kauf lässt sich ganz zurücknehmen. */
  isFresh(t: Unit) { return t.born === this.breakNo && this.phase === 'build'; }
  sellValue(t: Unit) { return t.kind === 'wall' || this.isFresh(t) ? t.spent : Math.floor(t.spent * SELL_RATE); }
  private sell(p: Player, cell: number): Refusal {
    const t = this.units.get(cell);
    if (!this.running || !t) return 'occupied';
    if (t.owner !== p.slot && this.players[t.owner]?.online) return 'occupied';
    const back = this.sellValue(t); p.gold += back; p.log.spent -= back; this.rate(t);
    this.vacate(t);
    return '';
  }

  /** Merkt sich die stärkste Figur einer Person. */
  private rate(t: Unit) { const p = this.players[t.owner]; if (p && t.kind !== 'wall' && t.dmg > (p.log.best?.dmg ?? 0)) p.log.best = { kind: t.kind, who: t.who, level: t.level, dmg: Math.round(t.dmg) }; }
  /** So viele Sekunden wurde gespielt. */
  time = 0;

  // ---------- Ablauf ----------
  private begin() { this.wave = 1; this.lay(this.site ? TOWN : Math.min(MAX_PLAYERS, this.players.length)); this.warn(); this.phase = 'build'; this.timer = FIRST_BREAK; this.breakNo = 1; }
  /** Tore, aus denen in dieser Welle jemand kommt. Wer weg ist, dessen Tor bleibt zu. In der Stadt geht alle fünf Wellen ein weiteres auf. */
  private doors(wave = this.wave): number[] {
    const all = this.map.gates.map((_, i) => i); if (all.length === 1) return all; let own = all.filter(i => this.isOn(i)); if (!own.length) own = [0];
    return this.map.town ? [...own, ...laterGates(this.map, own).slice(0, Math.floor((wave - 1) / TOWN_EVERY))].sort((a, b) => a - b) : own;
  }
  /** In dieser Reihenfolge schickt eine Welle ihre Gegner durch die Tore. In der Stadt sind die eigenen doppelt so oft dran wie die später geöffneten. */
  turns(wave = this.wave): number[] { const open = this.doors(wave), own = this.map.town ? open.filter(i => this.isOn(i)) : []; return own.length && own.length < open.length ? [...open, ...own] : open; }
  /** Zeigt in der Stadt schon in der Baupause, welche Tore als nächstes aufgehen. */
  private warn() { if (!this.map.town) return; this.open = this.doors(); this.reflow(); if (this.nextDoor >= 0) for (const p of this.players) p.gold += TOWN_PAY(this.wave); }
  /** Das Tor, das nach dieser Welle aufgeht, sonst -1. */
  get nextDoor() { if (!this.map.town || this.wave % TOWN_EVERY || this.wave >= WAVES.length) return -1; const own = this.map.gates.map((_, i) => i).filter(i => this.isOn(i)); return laterGates(this.map, own).find(i => !this.open.includes(i)) ?? -1; }
  /** Für so viele Bahnen reicht eine Welle. In der Stadt zählen die Leute, auch wenn sich die Gegner auf mehr Tore verteilen. */
  get load() { return this.map.town ? Math.max(1, this.players.filter(p => p.online).length) : this.open.length; }
  private reset() {
    const keep = this.players.filter(p => p.online);
    const fresh = new Sim();
    Object.assign(this, fresh, { site: this.site, tick: this.tick, buildVersion: this.buildVersion + 1, shotSeq: this.shotSeq, castSeq: this.castSeq });
    keep.forEach((p, i) => this.players.push({ slot: i, name: p.name, gold: START_GOLD, ready: false, auto: p.auto, online: true, dmg: 0, kills: 0, race: p.race, souls: 0, over: 0, log: blank() }));
  }
  /** Lebenspunkte eines Gegners in dieser Welle, mit Schwierigkeit und Spielerzahl. */
  creepHp(kind: CreepKind, wave = this.wave) {
    return CREEPS[kind].hp * Math.pow(HP_GROWTH, wave - 1) * (EARLY[wave - 1] ?? 1) * DIFFICULTY[this.diff].hp * (this.map.town ? TOWN_HP : LANE_HP)[Math.min(MAX_PLAYERS, this.load) - 1];
  }
  /** Was ein Gegner aus einer Gruppe von `n` aushält und jeder Person bringt. Zu mehreren kommen weniger, dafür zähere, siehe `startWave`. */
  foe(kind: CreepKind, n: number) { const worth = this.load > 1 ? n / LANE_SWARM(n) : 1; return { hp: this.creepHp(kind) * worth, gold: (CREEPS[kind].gold * worth) / this.load }; }
  private startWave() {
    this.phase = 'wave'; this.waveTime = 0; this.queue = []; this.cut = 0;
    this.open = this.doors(); this.reflow(); const load = this.load, turn = this.turns(), gates = turn.length;
    for (const g of WAVES[this.wave - 1].groups) {
      const n = load > 1 ? LANE_SWARM(g.n) : g.n, all = n * load, laps = Math.ceil(all / gates);                  // weniger Köpfe, dafür zäher und wertvoller
      for (let i = 0; i < all; i++) this.queue.push({ at: (g.delay ?? 0) + (Math.floor(i / gates) + (i % gates >= this.open.length ? 0.5 : 0)) * g.gap * (g.n / laps), kind: g.kind, gate: turn[(i + this.wave * +(all % gates > 0)) % gates], gold: g.n / n });
    }
    this.queue.sort((a, b) => a.at - b.at);
    for (const p of this.players) { p.ready = false; p.over = 0; }
  }
  private spawn(kind: CreepKind, gate = 0, worth = 1) {
    const def = CREEPS[kind], hp = this.creepHp(kind) * worth, id = this.nextId++, G = this.map.gates[gate], ex = this.map.exit, one = this.map.gates.length === 1;
    // Wer fliegt, folgt zuerst der Bahn bis ans Ende und dreht erst dort zur Mitte ab.
    const lane = def.fly ? [-2, 2, 0][id % 3] : 0, gx = G.cell % W, gy = (G.cell / W) | 0;
    this.creeps.push({
      id, kind, x: gx + lane, y: gy + G.side, tx: gx + lane, ty: def.fly ? (G.side < 0 ? G.rect[3] : G.rect[1]) : gy, leg: def.fly ? 1 : 0, hp, max: hp, gate, out: one, gold: def.gold * worth / this.load,
      armor: def.armor, slow: 0, slowT: 0, stunT: 0, burn: 0, burnT: 0, burner: null, frost: 0, iceT: 0, steady: 0, hexT: 0,
    });
  }

  /** So viel schneller als die Uhr läuft das Spiel gerade. Die Baupause dauert immer gleich lang, sonst bliebe keine Zeit zum Bauen. */
  get tempo() { return this.phase === 'wave' ? this.pace : 1; }
  /** Rechnet so viele Sekunden weiter. Mehr Tempo heisst mehr Schritte, nie grössere: Darum trifft jeder Schuss wie bei 1×. */
  advance(secs: number) { this.due += secs; while (this.due >= TICK / this.tempo) { this.due -= TICK / this.tempo; this.step(); } }
  step() {
    this.tick++; if (this.running) this.time += TICK;
    if (this.phase === 'build') {
      this.timer -= TICK;
      const on = this.players.filter(p => p.online);
      const ready = on.filter(p => p.ready).length, all = on.length > 0 && ready === on.length; if (ready * 2 > on.length && this.timer > HURRY) { this.cut += this.timer - HURRY; this.timer = HURRY; }
      if (all) { const bonus = Math.floor((Math.max(0, this.timer) + this.cut) / EARLY_GOLD);      // auch die Zeit zählt, um die HURRY die Pause schon gekürzt hat
        for (const p of on) p.gold += bonus; }
      if (all || this.timer <= 0) this.startWave();
      return;
    }
    if (this.phase !== 'wave') return;
    this.waveTime += TICK;
    while (this.queue.length && this.queue[0].at <= this.waveTime) { const q = this.queue.shift()!; this.spawn(q.kind, q.gate, q.gold); }
    this.explode();
    this.burnCreeps();
    this.moveCreeps();
    this.tread();
    this.moveMinions();
    this.fire();
    this.land();
    this.landUlts();
    if (this.lives <= 0) { this.lives = 0; this.phase = 'lost'; for (const u of this.units.values()) this.rate(u); return; }
    if (!this.queue.length && !this.creeps.length) {
      this.hits = []; this.blows = []; this.bangs = []; this.minions = []; this.patches = [];
      if (this.wave >= WAVES.length) { this.phase = 'won'; for (const u of this.units.values()) this.rate(u); return; }
      for (const p of this.players) p.gold += WAVE_GOLD(this.wave);
      for (const u of this.units.values()) { const h = this.harvest(u), p = this.players[u.owner]; if (h && p) p.gold += h; const rate = this.speedOfGrowth(u), full = Math.max(GROWTH.max * UNITS[u.kind].root, u.buff.full); if (rate && u.grow < full) u.grow = Math.min(full, u.grow + GROWTH.step * rate); u.hot = u.heat = 0; }
      this.wave++; this.breakNo++; this.phase = 'build'; this.timer = BREAK; for (const p of this.players) p.ready = p.auto; this.warn();
    }
  }

  /** Ernte einer Figur nach dieser Welle: Je länger sie steht, desto mehr. */
  harvest(u: Unit) { const h = UNITS[u.kind].harvest; return h ? Math.min(HARVEST.max, h + HARVEST.more * Math.max(0, this.breakNo - u.born)) * u.level : 0; }
  /** Wie schnell jemand wächst. Der Dornhain wächst von selbst, die anderen nur beim Wirtshaus. */
  private speedOfGrowth(u: Unit) { const d = UNITS[u.kind]; return d.dmg ? (d.race === 1 ? Math.max(1, u.buff.grow) * d.root : Math.max(0, u.buff.grow - 1)) : 0; }

  /** Wer über liegende Kohle, die Feuerspur oder den Eisgrat läuft. */
  private tread() {
    if (!this.patches.length) return; this.patches = this.patches.filter(p => p.until > this.tick && p.left > 0);
    for (const p of this.patches) for (const c of this.creeps) {
      if (c.hp <= 0 || CREEPS[c.kind].fly || (c.x - p.x) ** 2 + (c.y - p.y) ** 2 > p.r * p.r || p.left <= 0) continue;
      if (p.slow) this.chill(c, p.slow, 0.4); if (p.burn && !p.hit.has(c.id)) { p.hit.add(c.id); p.left--; this.ignite(c, p.burn, p.unit); }
    }
  }
  private drop(x: number, y: number, r: number, time: number, left: number, burn: number, slow: number, unit: Unit) { this.patches.push({ x, y, r, until: this.tick + Math.round(time / TICK), left, burn, slow, unit, hit: new Set() }); }
  private moveCreeps() {
    let leaked = false;
    for (const c of this.creeps) {
      const def = CREEPS[c.kind];
      if (c.hexT > 0) c.hexT -= TICK; if (c.slowT > 0) { c.slowT -= TICK; if (c.slowT <= 0) c.slow = 0; }
      if (c.iceT > 0) c.iceT -= TICK;
      if (c.stunT > 0) { c.stunT -= TICK; continue; }
      if (c.steady > 0) c.steady -= TICK;
      let go = def.speed * (1 - c.slow) * TICK * (!def.fly && this.map.mud[cellAt(c.x, c.y)] ? 1 - MUD : 1);
      if (def.fly) {
        const dx = c.tx - c.x, dy = c.ty - c.y, l = Math.hypot(dx, dy); if (l <= go) { if (c.leg) { const ex = this.map.exit, lane = c.tx - (this.map.gates[c.gate].cell % W); c.leg = 0; c.tx = (ex % W) + (this.map.gates.length === 1 ? lane : lane * 0.4); c.ty = (ex / W) | 0; } else { this.leak(c); leaked = true; } continue; }
        c.x += (dx / l) * go; c.y += (dy / l) * go; if (!c.out) this.escape(c); continue;
      }
      while (go > 0) {
        const dx = c.tx - c.x, dy = c.ty - c.y, l = Math.hypot(dx, dy);
        if (l > go) { c.x += (dx / l) * go; c.y += (dy / l) * go; break; }
        c.x = c.tx; c.y = c.ty; go -= l;
        const cell = c.tx + c.ty * W;
        if (cell === this.map.exit) { this.leak(c); leaked = true; break; }
        if (!c.out) this.escape(c);
        const n = nextCell(cell, this.dist, this.blocked, c.id);
        if (n === cell) break;
        c.tx = n % W; c.ty = (n / W) | 0;
      }
    }
    if (leaked) this.creeps = this.creeps.filter(c => c.hp > 0);
  }
  /** Zählt, wie viele Gegner aus einer Bahn ins gemeinsame Feld gelangen. */
  private escape(c: Creep) { const x = Math.round(c.x), y = Math.round(c.y); if (x < 0 || y < 0 || x >= W || y >= H || this.map.zone[x + y * W] !== -1) return; c.out = true; const p = this.players[c.gate]; if (p) { p.over++; p.log.over++; } }
  private leak(c: Creep) { this.lives -= CREEPS[c.kind].lives; this.leaks[this.wave] = (this.leaks[this.wave] ?? 0) + CREEPS[c.kind].lives; c.hp = 0; }
  /** Restweg bis zum Brunnen. Alle zielen auf den Gegner, der am weitesten ist. */
  private remaining(c: Creep) {
    if (CREEPS[c.kind].fly) return Math.hypot(c.tx - c.x, c.ty - c.y) + (c.leg ? Math.hypot(c.tx - (this.map.exit % W), c.ty - ((this.map.exit / W) | 0)) : 0);
    return this.dist[c.tx + c.ty * W] + Math.abs(c.tx - c.x) + Math.abs(c.ty - c.y);
  }

  private canHit(def: UnitDef, c: Creep) { return CREEPS[c.kind].fly ? def.air : def.ground; }
  /** Wen jemand angreift: den Vordersten in Reichweite, den Stärksten oder zuerst, wer noch nicht verflucht ist. */
  private pick(u: Unit, reach: number, skip = -1): Creep | null {
    const def = UNITS[u.kind], tx = u.cell % W, ty = (u.cell / W) | 0, r2 = reach * reach;
    let best: Creep | null = null, bs = Infinity;
    for (const c of this.creeps) {
      if (c.hp <= 0 || c.id === skip || !this.canHit(def, c)) continue;
      const dx = c.x - tx, dy = c.y - ty, d2 = dx * dx + dy * dy;
      if (d2 > r2 || d2 < def.near * def.near) continue;
      const s = def.pick === 'strong' ? -c.hp : this.remaining(c) + (def.pick === 'fresh' && c.hexT > 0.4 ? 1000 : 0);
      if (s < bs) { bs = s; best = c; }
    }
    return best;
  }
  private fire() {
    if (!this.creeps.length) return;
    for (const t of this.units.values()) {
      const def = UNITS[t.kind];
      if (!def.dmg) continue;
      const special = t.level >= def.ult.from;
      if (special && t.energy >= 1) { t.full += TICK; if ((t.want || t.full >= ULT_WAIT) && this.cast(t)) continue; }
      if (t.heatT > 0) { t.heatT -= TICK; if (t.heatT <= 0) t.heat = 0; }
      t.cd -= TICK * (1 + t.heat);
      if (t.cd > 0) continue;
      if (def.summon) { t.cd = def.cd; const c = this.nearPath(t.cell); if (c >= 0) this.raise(c % W, (c / W) | 0, unitDamage(t.kind, t.level) * this.grown(t), RISE.hits[t.level - 1], t); continue; }
      const best = this.pick(t, unitRange(t.kind, t.level) + t.buff.reach);
      if (!best) { t.cd = 0; if (def.cone && t.hot && (t.idle += TICK) > HOT.cool && !(top(t, 'steady') && this.creeps.some(c => c.burnT > 0))) t.hot = 0; continue; }
      t.cd = def.cd; t.idle = 0; t.n++; if (def.cone) t.hot = Math.min(1, t.hot + def.cd / HOT.rise);
      if (special) t.energy = Math.min(1, t.energy + (def.cd / ULT_TIME) * (1 + t.buff.charge));
      this.shoot(t, best); if (top(t, 'back')) this.shoot(t, best, 0.45);
      if (top(t, 'twin')) { const other = this.pick(t, unitRange(t.kind, t.level) + t.buff.reach, best.id); if (other) this.shoot(t, other); }
    }
    while (this.shots.length && this.tick - this.shots[0].tick > 12) this.shots.shift();
    while (this.casts.length && this.tick - this.casts[0].tick > 24) this.casts.shift();
  }

  private shoot(t: Unit, c: Creep, later = 0) {
    this.hits.push({ at: this.tick + Math.max(1, Math.round((UNITS[t.kind].flight + later) / TICK)), target: c.id, x: c.x, y: c.y, unit: t, n: t.n, power: later ? 0.5 : 1 });        // auf dem Rückweg halb so hart
    if (!later) this.shots.push({ seq: ++this.shotSeq, from: t.cell, to: c.id, kind: UNIT_KINDS.indexOf(t.kind), tick: this.tick });
  }

  // ---------- Spezialattacken ----------
  private cast(u: Unit): boolean {
    const ult = UNITS[u.kind].ult, reach = unitRange(u.kind, u.level) + u.buff.reach + 1, lead = this.pick(u, ult.aim === 'all' ? STORM : reach);
    if (!lead) return false;
    let pts: number[] = [];
    if (ult.aim === 'target') {
      const hx = u.cell % W, hy = (u.cell / W) | 0; let best = lead, most = -1;
      for (const c of this.creeps) {
        if ((c.x - hx) ** 2 + (c.y - hy) ** 2 > reach * reach) continue;
        let n = 0; for (const o of this.creeps) if ((o.x - c.x) ** 2 + (o.y - c.y) ** 2 < ult.radius ** 2) n += isBoss(o.kind) ? 6 : 1;
        if (n > most) { most = n; best = c; }
      }
      pts = [clampX(best.x), clampY(best.y)];
    } else if (ult.aim === 'path') {
      // Vom vordersten Gegner in Reichweite zurück Richtung Tor. Steht er noch am Tor, reicht die Bahn weiter nach vorn.
      let route: number[] = [], at = 0, bd = Infinity;
      for (const g of this.open) { const r = this.routes[g]; r.forEach((c, i) => { const d = (c % W - lead.x) ** 2 + (((c / W) | 0) - lead.y) ** 2 + (g === lead.gate ? 0 : 0.01); if (d < bd) { bd = d; at = i; route = r; } }); }
      const end = Math.min(route.length - 1, Math.max(at + 1, ult.hits - 1));
      for (let i = 0; i < ult.hits; i++) { const c = route[Math.max(0, end - i)]; pts.push(c % W, (c / W) | 0); }
    } else pts = [u.cell % W, (u.cell / W) | 0];
    { const p = this.players[u.owner]; if (p) p.log.ults++; } u.energy = 0; u.full = 0; u.want = false; u.cd = Math.max(u.cd, ult.delay);
    const laps = top(u, 'again') ? 2 : 1; for (let i = 0; i < ult.hits * laps; i++) this.blows.push({ at: this.tick + Math.round((ult.delay + i * ult.every) / TICK), i, unit: u, level: u.level, pts });
    this.casts.push({ seq: ++this.castSeq, cell: u.cell, kind: UNIT_KINDS.indexOf(u.kind), level: u.level, tick: this.tick, pts });
    return true;
  }
  private landUlts() {
    if (!this.blows.length) return;
    const later: Blow[] = []; let died = false;
    for (const b of this.blows) {
      if (b.at > this.tick) { later.push(b); continue; }
      const u = b.unit, ult = UNITS[u.kind].ult, dmg = ultDamage(u.kind, b.level) * this.grown(u);
      let x = b.pts[0], y = b.pts[1];
      if (ult.aim === 'path') { const i = b.i % ult.hits; x = b.pts[i * 2]; y = b.pts[i * 2 + 1]; if (b.level >= MAX_LEVEL && UNITS[u.kind].top === 'trail') this.drop(x, y, TRAIL.radius, TRAIL.time, 1e9, ult.burn * UP_DMG[b.level - 1], 0, u); }
      if (b.i === ult.hits - 1 && b.level >= MAX_LEVEL && UNITS[u.kind].top === 'wake') for (let i = 0; i < RISE.wake; i++) this.raise(x + Math.sin(i * 2.5) * 0.5, y + Math.cos(i * 2.5) * 0.5, unitDamage(u.kind, b.level) * 0.5, RISE.hits[0], u);
      if (ult.aim === 'scatter') {
        const reach = (unitRange(u.kind, b.level) + 1.5) ** 2, near = this.creeps.filter(c => c.hp > 0 && (c.x - b.pts[0]) ** 2 + (c.y - b.pts[1]) ** 2 < reach);
        if (!near.length) continue;
        const c = near[(b.i * 7) % near.length]; x = c.x; y = c.y;
      }
      for (const c of this.creeps) {
        if (c.hp <= 0) continue;                                     // Spezialattacken treffen Boden und Luft
        if ((c.x - x) ** 2 + (c.y - y) ** 2 > (ult.aim === 'all' ? STORM : ult.radius) ** 2) continue;
        if (ult.stun) this.stun(c, ult.stun, UNITS[u.kind].race === 2);
        if (ult.slow) this.chill(c, ult.slow, ult.slowTime);
        if (ult.burn) this.ignite(c, ult.burn * UP_DMG[b.level - 1], u);
        died = this.hurt(c, dmg, u) || died;
      }
    }
    this.blows = later;
    if (died) this.creeps = this.creeps.filter(c => c.hp > 0);
  }
  /** Zuwachs aus überstandenen Wellen und Fels. */
  private grown(u: Unit) { return (1 + u.grow) * (1 + u.buff.dmg); }
  /** Glutklan: Wer brennend stirbt, reisst die Nachbarn mit. */
  private explode() {
    if (!this.bangs.length) return;
    const now = this.bangs; this.bangs = []; let died = false;
    for (const b of now) {
      const r = BLAST.radius * this.help('blast', b.x, b.y, 1);
      for (const k of this.helpers) { const h = UNITS[k.kind].help!.heat, R = helpRange(k.kind, k.level) ** 2; if (!h || (k.cell % W - b.x) ** 2 + (((k.cell / W) | 0) - b.y) ** 2 > R) continue; for (const u of this.units.values()) if (UNITS[u.kind].race === 0 && near2(u.cell, k.cell) <= R + 1e-6) { u.heat = Math.min(HEAT.max, u.heat + h[k.level - 1]); u.heatT = HEAT.time; } }
      for (const c of this.creeps) if (c.hp > 0 && (!CREEPS[c.kind].fly || b.fly) && (c.x - b.x) ** 2 + (c.y - b.y) ** 2 < r * r) { this.ignite(c, b.dmg * 0.25, b.unit); died = this.wound(c, b.dmg, b.unit) || died; }
    }
    if (died) this.creeps = this.creeps.filter(c => c.hp > 0);
  }
  /** Schattenhof: Skelette laufen vom Ort ihrer Erweckung zum Tor und schlagen zu, bis sie zerfallen. */
  private raise(x: number, y: number, dmg: number, hits: number, unit: Unit) {
    const tx = Math.max(0, Math.min(W - 1, Math.round(x))), ty = Math.max(0, Math.min(H - 1, Math.round(y)));
    if (this.minions.length >= RISE.cap || this.back[tx + ty * W] >= FAR) return;
    this.minions.push({ id: this.nextId++, x, y, tx, ty, dmg, hits: hits + this.help('bones', x, y, 0), cd: 0.4, unit });
  }
  private nearPath(cell: number) { let best = -1, bd = 9; for (const g of this.open) for (const c of this.routes[g]) { const d = (c % W - cell % W) ** 2 + (((c / W) | 0) - ((cell / W) | 0)) ** 2; if (d <= bd) { bd = d; best = c; } } return best; }
  private moveMinions() {
    if (!this.minions.length) return; let died = false;
    for (const m of this.minions) {
      m.cd -= TICK; const foe = this.creeps.find(c => c.hp > 0 && !CREEPS[c.kind].fly && (c.x - m.x) ** 2 + (c.y - m.y) ** 2 < 0.55 ** 2);
      if (foe) { if (m.cd <= 0) { m.cd = 0.5; m.hits--; this.stun(foe, 0.35); this.bony = true; died = this.hurt(foe, m.dmg, m.unit) || died; this.bony = false; } continue; }
      let go = RISE.speed * TICK;
      while (go > 0) {
        const dx = m.tx - m.x, dy = m.ty - m.y, l = Math.hypot(dx, dy);
        if (l > go) { m.x += (dx / l) * go; m.y += (dy / l) * go; break; }
        m.x = m.tx; m.y = m.ty; go -= l; const cell = m.tx + m.ty * W, n = this.back[cell] === 0 ? cell : nextCell(cell, this.back, this.blocked, m.id);
        if (n === cell) { m.hits = 0; break; }
        m.tx = n % W; m.ty = (n / W) | 0;
      }
    }
    this.minions = this.minions.filter(m => m.hits > 0);
    if (died) this.creeps = this.creeps.filter(c => c.hp > 0);
  }
  private ignite(c: Creep, dps: number, u: Unit) { if (dps >= c.burn || c.burnT <= 0) { c.burn = dps; c.burner = u; } c.burnT = BURN_TIME; }
  private burnCreeps() {
    let died = false;
    for (const c of this.creeps) {
      if (c.burnT <= 0 || !c.burner) continue;
      c.burnT -= TICK; died = this.wound(c, c.burn * TICK, c.burner) || died;
      if (c.burnT <= 0) { c.burn = 0; c.burner = null; }
    }
    if (died) this.creeps = this.creeps.filter(c => c.hp > 0);
  }

  private land() {
    if (!this.hits.length) return;
    const later: Hit[] = [];
    let died = false;
    for (const h of this.hits) {
      if (h.at > this.tick) { later.push(h); continue; }
      const u = h.unit, def = UNITS[u.kind], big = wide(u.kind, u.level), ux = u.cell % W, uy = (u.cell / W) | 0, reach = unitRange(u.kind, u.level) + u.buff.reach;
      const dmg = unitDamage(u.kind, u.level) * this.grown(u) * (1 + HOT.max * u.hot) * (top(u, 'giant') && h.n % GIANT.every === 0 ? GIANT.dmg : 1) * h.power;
      const main = this.creeps.find(c => c.id === h.target && c.hp > 0);
      const x = main ? main.x : h.x, y = main ? main.y : h.y, fire = Math.max(def.burn * UP_DMG[u.level - 1] * (1 + u.buff.dmg), def.spread && main && main.burnT > 0 ? main.burn : 0), cold = def.race === 2 ? Math.min(def.frost || FREEZE.hits, u.buff.frost || 99) : 0;
      const strike = (c: Creep, power: number) => {
        if (def.slow) this.chill(c, def.slow, def.slowTime); if (def.rank === 2 && !def.chain) this.shove(c);
        if (fire) this.ignite(c, fire, u); if (def.curse) c.hexT = def.curse;
        if (cold && c.stunT <= 0 && (++c.frost >= cold || (top(u, 'quake') && h.n % QUAKE === 0))) { c.frost = 0; this.stun(c, FREEZE.time, true); }
        const dead = this.hurt(c, power * (def.execute && c.hp < c.max * 0.4 ? 1 + def.execute : 1) * (CREEPS[c.kind].fly ? 1 + def.airBonus : 1), u); if (dead && top(u, 'cut')) u.cd = 0; died = dead || died;
      };
      if (top(u, 'coals')) this.drop(x, y, COALS.radius, COALS.time, COALS.n, fire, 0, u);
      if (def.line) {
        // Gerade durch alle hindurch, die in einer Reihe laufen
        const l = Math.hypot(x - ux, y - uy) || 1, dx = (x - ux) / l, dy = (y - uy) / l, far = reach + beyond(u.kind, u.level);
        for (const c of this.creeps) { if (c.hp <= 0 || !this.canHit(def, c)) continue; const a = c.x - ux, b = c.y - uy, t = a * dx + b * dy; if (t >= 0 && t <= far && Math.abs(a * dy - b * dx) <= def.broad) strike(c, dmg); }
        if (top(u, 'ridge')) for (let t = 0.7; t < far; t += 1.1) { const a = Math.round(ux + dx * t), b = Math.round(uy + dy * t); if (a < 0 || b < 0 || a >= W || b >= H) break; if (!this.blocked[a + b * W]) this.drop(ux + dx * t, uy + dy * t, RIDGE.radius, RIDGE.time, 1e9, 0, def.slow, u); }
      } else if (def.cone || def.nova) {
        // Flammenkegel in Zielrichtung oder Stampfer rundherum
        const r2 = (reach + 0.2) ** 2, a = Math.atan2(y - uy, x - ux);
        for (const c of this.creeps) {
          if (c.hp <= 0 || !this.canHit(def, c) || (c.x - ux) ** 2 + (c.y - uy) ** 2 > r2) continue;
          if (def.cone) { const w = Math.atan2(c.y - uy, c.x - ux) - a; if (Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) > def.cone * big) continue; }
          strike(c, dmg);
        }
      } else if (def.splash) {
        for (const c of this.creeps) {
          if (c.hp <= 0 || !this.canHit(def, c)) continue;
          const d2 = (c.x - x) ** 2 + (c.y - y) ** 2;
          if (d2 <= (def.splash * big) ** 2) strike(c, d2 < 0.16 ? dmg : dmg * 0.7);
        }
      } else if (def.chain) {
        let left = hops(u.kind, u.level, u.buff), power = dmg, target: Creep | undefined = main; const done = new Set<number>();
        while (target && left-- > 0) {
          done.add(target.id); const from: Creep = target; strike(from, power); target = undefined;
          let bd = HOP * HOP; if (left) for (const c of this.creeps) {
            if (c.hp <= 0 || done.has(c.id) || !this.canHit(def, c)) continue;
            const d2 = (c.x - from.x) ** 2 + (c.y - from.y) ** 2;
            if (d2 < bd) { bd = d2; target = c; }
          }
          const boom = !target && top(u, 'burst'), r = boom ? BURST : def.bump * big;
          if (r) for (const c of this.creeps) if (c.hp > 0 && c !== from && this.canHit(def, c) && (c.x - from.x) ** 2 + (c.y - from.y) ** 2 <= r * r) strike(c, boom ? power : power * 0.5);
          power *= def.fall;
        }
      } else if (main) strike(main, dmg);
    }
    this.hits = later;
    if (died) this.creeps = this.creeps.filter(c => c.hp > 0);
  }
  /** Hält einen Gegner fest. Danach ist er kurz dagegen gefeit, damit niemand ewig feststeckt. Bosse spüren nur einen Drittel. */
  private stun(c: Creep, time: number, ice = false) {
    if (c.stunT <= 0 && c.steady > 0) return; const t = isBoss(c.kind) ? time * 0.3 : time; c.stunT = Math.max(c.stunT, t); c.steady = Math.max(c.steady, t * (isBoss(c.kind) ? 2 : 0.7)); if (ice) c.iceT = c.stunT;
  }
  /** Wuchtiger Schlag: Der Gegner rutscht ein Stück auf dem Weg zurück, den er gekommen ist. Wer gerade festgehalten wurde, bleibt stehen. */
  private shove(c: Creep) {
    if (CREEPS[c.kind].fly || isBoss(c.kind) || c.steady > 0) return; const dx = c.x - c.tx, dy = c.y - c.ty, l = Math.hypot(dx, dy); if (l < 0.05) return;
    const far = Math.min(SHOVE, Math.max(0, 1 - l)); c.x += (dx / l) * far; c.y += (dy / l) * far; c.steady = 0.9;
  }
  private chill(c: Creep, amount: number, time: number) {
    c.slow = Math.max(c.slow, isBoss(c.kind) ? amount * 0.5 : amount); c.slowT = Math.max(c.slowT, time);
  }
  private hurt(c: Creep, raw: number, t: Unit): boolean {
    if (c.hp <= 0) return false;
    const armor = c.armor && c.armor * (1 - UNITS[t.kind].pierce) * (c.burnT > 0 ? 1 - this.help('melt', c.x, c.y, MELT) : 1);
    return this.wound(c, raw * (1 - armor), t);
  }
  private wound(c: Creep, raw: number, t: Unit): boolean {
    if (c.hp <= 0) return false;
    const dealt = Math.min(c.hp, c.hexT > 0 ? raw * (1 + CURSE) : raw);
    c.hp -= dealt; t.dmg += dealt;
    const p = this.players[t.owner];
    if (p) { p.dmg += dealt; p.log.ranks[UNITS[t.kind].rank] += dealt; }
    if (c.hp > 0.01) return false;
    c.hp = 0;
    if (p) p.kills++;
    if (c.burnT > 0 && c.burner && UNITS[c.burner.kind].race === 0) this.bangs.push({ x: c.x, y: c.y, dmg: c.max * BLAST.share * (UNITS[c.burner.kind].rank ? 1 : BLAST.weak), unit: c.burner, fly: CREEPS[c.kind].fly && top(c.burner, 'airfire') });
    if (p && UNITS[t.kind].race === 3 && !CREEPS[c.kind].fly && (p.souls += (this.bony ? RISE.again : 1) * RISE.every / this.help('rise', c.x, c.y, RISE.every, true)) >= RISE.every - 1e-6) { p.souls = 0; this.raise(c.x, c.y, c.max * RISE.share, RISE.dead, t); }
    // Alle bekommen gleich viel, damit niemand um Abschüsse streitet. Jede Bahn bringt so viel ein wie die Karte für eine Person.
    this.pot += c.gold; const coins = Math.floor(this.pot + 1e-6); if (coins) { this.pot -= coins; for (const q of this.players) if (q.online) q.gold += coins; }
    return true;
  }
}

/** Reichweite der Spezialattacken, die «alle weitherum» treffen. */
const STORM = 12;
export const isBoss = (k: CreepKind) => k === 'ogre' || k === 'king';
export const valid = (c: number) => Number.isInteger(c) && c >= 0 && c < W * H;
const clampX = (x: number) => Math.max(0, Math.min(W - 1, x)), clampY = (y: number) => Math.max(0, Math.min(H - 1, y));
const cellAt = (x: number, y: number) => Math.round(x) + Math.round(y) * W;

// ---------- Übertragung ----------
// Zahlen stehen in Basis 92 mit fester Breite: alle druckbaren Zeichen ausser Anführungszeichen und Backslash.
// Vier volle Bahnen bleiben so unter 4 KB, mehr trägt der Raum im Artefakt nicht. Grössere Stände teilt `parcels` auf.
const SIGNS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter(c => c !== '"' && c !== '\\').join(''), B = SIGNS.length, VALUE = new Int16Array(128); for (let i = 0; i < B; i++) VALUE[SIGNS.charCodeAt(i)] = i;
const put = (n: number, w: number) => { let v = Math.max(0, Math.min(B ** w - 1, Math.round(n))), s = ''; for (let i = 0; i < w; i++) { s = SIGNS[v % B] + s; v = Math.floor(v / B); } return s; };
const get = (s: string, i: number, w: number) => { let v = 0; for (let k = 0; k < w; k++) v = v * B + VALUE[s.charCodeAt(i + k)]; return v; };
/** Orte auf ein Dreizehntel Feld genau, in drei Zeichen. */
const FINE = 13, WIDE = (W + 1) * FINE, putAt = (x: number, y: number) => put(Math.max(0, Math.min(WIDE - 1, Math.round((x + 1) * FINE))) + WIDE * Math.max(0, Math.round((y + 1) * FINE)), 3), getAt = (s: string, i: number) => { const v = get(s, i, 3); return { x: (v % WIDE) / FINE - 1, y: Math.floor(v / WIDE) / FINE - 1 }; };
/** Gegner stehen noch neunmal feiner im Stand, je einer in einem Zeichen von `cf`. Sonst ruckeln sie, weil ein Schritt kaum länger ist als die Rundung. */
const SHARP = 9, sharp = (at: string, x: number, y: number) => { const p = getAt(at, 0), q = (v: number) => Math.max(0, Math.min(SHARP - 1, Math.round(v * FINE * SHARP) + 4)); return put(q(x - p.x) + SHARP * q(y - p.y), 1); };
const IDS = B * B;

export interface Snapshot {
  t: number; sp: number; mp: number; ld: number; og: number; ph: Phase; w: number; tm: number; lv: number; df: Difficulty; bv: number;
  wl: string; un: string; en: string; cr: string; mi: string; sh: string; sq: number; ul: string; uq: number;
  p: [name: string, gold: number, ready: 0 | 1, online: 0 | 1, dmg: number, kills: number, race: number, over: number, auto: 0 | 1][];
  pg: [slot: number, cell: number, tick: number][];
  /** Feine Orte der Gegner, siehe `sharp`. Fehlt im Raum des Artefakts, wenn der Platz nicht reicht. */
  cf?: string;
  /** Rechenschritt, aus dem die Gegner stammen. Nur gesetzt, wenn der Stand in Teilen ankam. */
  ct?: number;
  /** Auswertung, nur am Schluss der Partie: Sekunden, verlorene Leben je Welle und je Person ihr Tun. */
  st?: { t: number; lk: number[]; p: Log[] };
}
export interface UnitView { cell: number; kind: UnitKind; level: number; owner: number; fresh: boolean; energy: number; grown: number; who: number }
export interface MinionView { id: number; x: number; y: number }
export interface CreepView { id: number; kind: CreepKind; x: number; y: number; hp: number; slowed: boolean; stunned: boolean; burning: boolean; iced: boolean; cursed: boolean }
export interface CastView { seq: number; cell: number; kind: UnitKind; level: number; pts: [number, number][] }

const KINDS = UNIT_KINDS.length, FRESH = 40;      // FRESH: in dieser Baupause aufgestellt, sonst Zuwachs in Schritten von GROWTH.step
export function encode(s: Sim): Snapshot {
  // Palisaden, nach Person getrennt. Sie stehen meist dicht: Der Abstand zur vorigen passt in ein Zeichen, bei grossen Lücken steht das Feld in dreien.
  let wl = '', before = 0, whose = -1; for (const t of [...s.units.values()].filter(u => u.kind === 'wall').sort((a, b) => a.owner - b.owner || a.cell - b.cell)) { if (t.owner !== whose) { whose = t.owner; before = 0; wl += put(B - 1, 1) + put(whose, 1); } const gap = t.cell - before; before = t.cell; wl += gap < B - 2 ? put(gap, 1) : put(B - 2, 1) + put(t.cell, 2); }
  let un = '', en = '', cr = '', cf = '', mi = '', sh = '', ul = '', id = 0;
  for (const t of s.units.values()) {
    if (t.kind === 'wall') continue;
    un += put(t.cell + W * H * (UNIT_KINDS.indexOf(t.kind) + KINDS * (t.level - 1 + 3 * (t.owner + 8 * (t.who + 8 * (s.isFresh(t) && !t.grow ? FRESH : Math.min(FRESH - 1, Math.round(t.grow / GROWTH.step))))))), 5);
    if (t.level >= UNITS[t.kind].ult.from) en += put(t.energy * 90, 1);
  }
  for (const c of s.creeps) {
    const step = c.id - id; id = c.id; cr += step > 0 && step < B - 1 ? put(step, 1) : put(B - 1, 1) + put(c.id % IDS, 2);
    const at = putAt(c.x, c.y); cr += put(Math.ceil((c.hp / c.max) * 35) + 36 * (CREEP_KINDS.indexOf(c.kind) * 32 + (c.hexT > 0 ? 16 : 0) + (c.slowT > 0 ? 1 : 0) + (c.stunT > 0 ? 2 : 0) + (c.burnT > 0 ? 4 : 0) + (c.iceT > 0 ? 8 : 0)), 2) + at; cf += sharp(at, c.x, c.y);
  }
  for (const m of s.minions) mi += put(m.id % IDS, 2) + putAt(m.x, m.y);
  for (const q of s.shots) sh += put(q.from, 2) + put(q.to % IDS, 2);
  for (const q of s.casts) ul += put(q.cell, 2) + put(q.kind * 4 + q.level, 2) + put(q.pts.length / 2, 1) + Array.from({ length: q.pts.length / 2 }, (_, i) => putAt(q.pts[i * 2], q.pts[i * 2 + 1])).join('');
  return {
    t: s.tick, sp: s.pace, mp: s.map.id, ld: s.site, og: s.open.reduce((a, i) => a | (1 << i), 0), ph: s.phase, w: s.wave, tm: Math.max(0, Math.ceil(s.timer)), lv: s.lives, df: s.diff, bv: s.buildVersion, wl, un, en, cr, cf, mi, sh, sq: s.shotSeq, ul, uq: s.castSeq,
    p: s.players.map(p => [p.name, p.gold, p.ready ? 1 : 0, p.online ? 1 : 0, Math.round(p.dmg), p.kills, p.race, p.over, p.auto ? 1 : 0]),
    pg: s.pings.filter(q => s.tick - q.tick < 60).map(q => [q.slot, q.cell, q.tick]),
    ...(s.phase === 'won' || s.phase === 'lost' ? { st: { t: Math.round(s.time), lk: Array.from({ length: s.wave }, (_, i) => s.leaks[i + 1] ?? 0), p: s.players.map(p => ({ ...p.log, ranks: p.log.ranks.map(Math.round) })) } } : {}),
  };
}
/** Teilt einen Spielstand in Pakete auf, die höchstens `room` Zeichen lang sind. Jedes trägt die wichtigsten Werte, der Empfänger behält den Rest vom letzten Mal. */
export function parcels(s: Snapshot, room: number): Partial<Snapshot>[] {
  const { cf, ...lean } = s; if (cf && JSON.stringify(s).length <= room) return [s];      // die feinen Orte reisen nur mit, wenn alles in ein Paket passt
  const { un, en, wl, cr, mi, sh, sq, ul, uq, st, ...head } = lean, base = JSON.stringify(head).length, out: { o: Partial<Snapshot>; n: number }[] = [];
  for (const q of [{ un, en }, { cr }, { wl }, { mi }, { sh, sq }, { ul, uq }, ...(st ? [{ st }] : [])] as Partial<Snapshot>[]) { const n = JSON.stringify(q).length, into = out.find(x => x.n + n <= room); if (into) { Object.assign(into.o, q); into.n += n; } else out.push({ o: { ...head, ...q }, n: base + n }); }
  return out.map(x => x.o);
}
export function decodeUnits(un: string, en = ''): UnitView[] {
  const out: UnitView[] = []; let e = 0;
  for (let i = 0; i + 5 <= un.length; i += 5) {
    let v = get(un, i, 5); const take = (n: number) => { const q = v % n; v = Math.floor(v / n); return q; };
    const u: UnitView = { cell: take(W * H), kind: UNIT_KINDS[take(KINDS)], level: take(3) + 1, owner: take(8), who: take(8), fresh: false, energy: 0, grown: v }; if (v === FRESH) { u.fresh = true; u.grown = 0; }
    if (u.level >= UNITS[u.kind].ult.from && e < en.length) u.energy = get(en, e++, 1) / 90;
    out.push(u);
  }
  return out;
}
export function decodeWalls(wl: string): UnitView[] { const out: UnitView[] = []; let cell = 0, owner = 0; for (let i = 0; i < wl.length;) { const v = get(wl, i++, 1); if (v === B - 1) { owner = get(wl, i++, 1); cell = 0; continue; } if (v === B - 2) { cell = get(wl, i, 2); i += 2; } else cell += v; out.push({ cell, kind: 'wall', level: 1, owner, fresh: false, energy: 0, grown: 0, who: 0 }); } return out; }
export function decodeCreeps(cr: string, cf = ''): CreepView[] {
  const out: CreepView[] = []; let id = 0;
  for (let i = 0; i < cr.length; i += 5) {
    const step = get(cr, i++, 1); if (step === B - 1) { id = get(cr, i, 2); i += 2; } else id = (id + step) % IDS;
    const v = get(cr, i, 2), f = Math.floor(v / 36), p = getAt(cr, i + 2); if (out.length < cf.length) { const q = get(cf, out.length, 1); p.x += ((q % SHARP) - 4) / FINE / SHARP; p.y += (Math.floor(q / SHARP) - 4) / FINE / SHARP; } out.push({ id, kind: CREEP_KINDS[f >> 5], ...p, hp: (v % 36) / 35, slowed: !!(f & 1), stunned: !!(f & 2), burning: !!(f & 4), iced: !!(f & 8), cursed: !!(f & 16) });
  }
  return out;
}
export function decodeMinions(mi: string): MinionView[] { const out: MinionView[] = []; for (let i = 0; i + 5 <= mi.length; i += 5) out.push({ id: get(mi, i, 2), ...getAt(mi, i + 2) }); return out; }
export function decodeShots(sh: string, last: number): { seq: number; from: number; to: number }[] {
  const n = sh.length / 4; return Array.from({ length: n }, (_, i) => ({ seq: last - n + 1 + i, from: get(sh, i * 4, 2), to: get(sh, i * 4 + 2, 2) }));
}
export function decodeCasts(ul: string, last: number): CastView[] {
  const out: CastView[] = [];
  for (let i = 0; i < ul.length;) {
    const v = get(ul, i + 2, 2), n = get(ul, i + 4, 1), pts: [number, number][] = []; for (let k = 0; k < n; k++) { const q = getAt(ul, i + 5 + k * 3); pts.push([q.x, q.y]); }
    out.push({ seq: 0, cell: get(ul, i, 2), kind: UNIT_KINDS[v >> 2], level: v & 3, pts }); i += 5 + n * 3;
  }
  out.forEach((c, i) => (c.seq = last - out.length + 1 + i));
  return out;
}
