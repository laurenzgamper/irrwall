// Das Gerüst aller Gegner: Baukasten mit Gelenken und Gang. Wie sie aussehen, steht in `gegner.ts`. Blick entlang +X, Füsse bei y = 0, Höhe etwa 1.
// Die Füsse haften beim Auftreten am Boden. Knie, Hüfte, Kopf und Schwanz ergeben sich daraus.
import * as THREE from 'three';
import { Kit, Fine, fine, shapeOf, cyl, cone, ball } from './models.ts';
import type { Id, Mat, Shape } from './models.ts';
import { thinned } from './thin.ts';
import type { CreepKind } from '../../shared/config.ts';

type V3 = [number, number, number];
const TAU = Math.PI * 2, frac = (v: number) => v - Math.floor(v), soft = (k: number) => k * k * (3 - 2 * k);

/** Gang: Schrittweite `reach`, Anteil der Zeit am Boden `stand`, Fusshöhe `lift`, Auf und Ab `bob`, dazu Neigung, Rollen, Hüftschwung und Verdrehen. */
export interface Gait { reach: number; stand: number; lift: number; bob: number; lean: number; roll: number; sway: number; twist: number; rock: number }
interface LegDef { name: string; x: number; y: number; z: number; r: number; phase: number; bend: number }
interface Leg extends LegDef { hip: THREE.Object3D; knee: THREE.Object3D; foot: THREE.Object3D; a: number; l: number }
export interface CreepModel { root: THREE.Group; J: Record<string, THREE.Object3D>; legs: Leg[]; hipY: number; gait: Gait; h: number; fly: boolean; kind: CreepKind }

/** Zeichnet Teile in Koordinaten der ganzen Figur und rechnet sie auf ihr Gelenk um. */
export class Build {
  kits = new Map<string, { k: Kit; at: V3; up: string }>(); legs: LegDef[] = [];
  part(name: string, at: V3, up = 'body') { const k = new Kit(); this.kits.set(name, { k, at, up }); return (m: Mat, g: THREE.BufferGeometry, c: number, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1, uv = 1, lit = 1) => { k.add(m, g, c, [p[0] - at[0], p[1] - at[1], p[2] - at[2]], r, s, uv, lit); }; }
  /** Bein aus Oberschenkel, Unterschenkel und Fuss mit Zehen. `y` ist die Höhe der Hüfte, `bend` 1 heisst Knie nach vorn. */
  leg(name: string, x: number, y: number, z: number, r: number, phase: number, skin: number, foot: number, claw = 0, bend = 1) {
    const l = (y - r * 0.6) * 0.545, up = this.part(name, [x, y, z], ''), low = this.part(name + 'k', [x, y - l, z], name), f = this.part(name + 'f', [x, y - 2 * l, z], name + 'k'); this.legs.push({ name, x, y, z, r, phase, bend });
    up('hide', ball(r * 1.05, 9, 7), skin, [x, y - r * 0.2, z], [0, 0, 0], [1.05, 1.15, 1]); up('hide', cyl(r * 0.98, r * 0.7, l * 1.05, 8), skin, [x, y - l * 0.5, z]); low('hide', ball(r * 0.72, 8, 6), skin, [x, y - l, z]); low('hide', cyl(r * 0.68, r * 0.5, l * 1.02, 7), skin, [x, y - l * 1.5, z]);
    f('hide', ball(r * 0.9, 9, 7), foot, [x + r * 0.45, y - 2 * l - r * 0.12, z], [0, 0, 0], [1.5, 0.62, 1.08]); for (const t of [-1, 0, 1]) { f('hide', ball(r * 0.34, 7, 5), foot, [x + r * 1.55, y - 2 * l - r * 0.3, z + t * r * 0.5], [0, 0, 0], [1.3, 0.8, 0.9]); if (claw) f('hide', cone(r * 0.14, r * 0.5, 5), claw, [x + r * 1.98, y - 2 * l - r * 0.38, z + t * r * 0.56], [0, 0, -1.75]); }
  }
}
export interface Draw { b: Build; gait: Gait; h: number; hipY: number; fly?: boolean }
export const G = (g: Partial<Gait>): Gait => ({ reach: 0.2, stand: 0.45, lift: 0.1, bob: 0.03, lean: 0.12, roll: 0.06, sway: 0.02, twist: 0.12, rock: 0, ...g });

const figures = (d: Draw) => [...d.b.kits].map(([n, k]) => [n, k.k.figure(n)] as const);
/** Eine fertige Zeichnung: Gelenke, grobe Netze und die einfache Form für Schatten und schwache Geräte. */
export interface Sketch { D: Draw; F: ReturnType<typeof figures>; low: Shape }
export const sketchOf = (draw: () => Draw): Sketch => { const D = draw(), F = figures(D); return { D, F, low: thinned(shapeOf(F.map(f => f[1]))) }; };
/** Nur die Netze, in einer Feinheit. */
export const netsOf = (draw: () => Draw, q = fine.q) => { const keep = fine.q; fine.q = q; try { return shapeOf(figures(draw()).map(f => f[1])); } finally { fine.q = keep; } };
/** Baut aus einer Zeichnung ein bewegliches Modell. `id` nennt der Werkstatt, was sie feiner bauen soll. */
export function make(kind: CreepKind, draw: () => Draw, id?: Id, done = sketchOf(draw)): () => CreepModel {
  const { D, F, low } = done, fein = new Fine(() => netsOf(draw), id), K = D.b.kits; fein.low = low;
  return () => {
    const root = new THREE.Group(), J: Record<string, THREE.Object3D> = {}; root.userData.fine = fein;
    for (const [n, g] of F) { const o = new THREE.Group(), { at, up } = K.get(n)!, U = up ? K.get(up)!.at : [0, 0, 0]; o.add(...g.clone().children); o.position.set(at[0] - U[0], at[1] - U[1], at[2] - U[2]); J[n] = o; } for (const [n] of F) (J[K.get(n)!.up] ?? root).add(J[n]);
    const legs = D.b.legs.map(l => ({ ...l, hip: J[l.name], knee: J[l.name + 'k'], foot: J[l.name + 'f'], a: l.r * 0.6, l: (l.y - l.r * 0.6) * 0.545 })), m: CreepModel = { root, J, legs, hipY: D.hipY, gait: D.gait, h: D.h, fly: !!D.fly, kind }; walk(m, { step: 0, go: 0, turn: 0, hurt: 0, t: 0, id: 0 }); return m;
  };
}
/** Wie weit der Schritt je Feld Weg vorrückt, damit die Füsse nicht rutschen. */
export const pace = (m: CreepModel, scale: number) => (Math.PI * m.gait.stand) / (m.gait.reach * scale);
/** Wie ein Gegner auf einen Treffer reagiert. Jede Art gehört zu einem Angriff, siehe `docs/voelker.md`. */
export type Blow = 'stoss' | 'feuer' | 'dorn' | 'kalt' | 'stampf' | 'seele';
/** Ein laufender Treffer: Sekunden seit dem Einschlag, Wucht und die Richtung vom Turm her, aus Sicht des Gegners. */
export interface Struck { how: Blow; t: number; amp: number; x: number; z: number }
/** Wie lange eine Reaktion dauert, in Sekunden. */
export const LASTS: Record<Blow, number> = { stoss: 0.6, feuer: 0.45, dorn: 0.7, kalt: 0.75, stampf: 0.8, seele: 0.85 };
/** `step` ist der Winkel im Schritt, `go` 0 bis 1 das Tempo, `turn` die Kurve, `hurt` ein Treffer ohne eigene Reaktion, `t` die Zeit in Sekunden. `fire` 0 bis 1: er brennt, `stiff` 0 bis 1: durchgefroren. */
export interface Motion { step: number; go: number; turn: number; hurt: number; t: number; id: number; struck?: Struck | null; fire?: number; stiff?: number }
/** Abweichung von der Gangart: einsinken, stauchen, verschieben, neigen, Kopf, Arme nach vorn und nach aussen, Füsse zurück, hochgeworfen. */
const P = { sink: 0, flat: 0, x: 0, z: 0, pitch: 0, roll: 0, twist: 0, head: 0, fore: 0, open: 0, drag: 0, hop: 0 };
/** Rechnet die Reaktion aus. Alle Werte beginnen und enden bei null, darum springt nichts. */
function flinch(q: Struck | null | undefined) {
  P.sink = P.flat = P.x = P.z = P.pitch = P.roll = P.twist = P.head = P.fore = P.open = P.drag = P.hop = 0; if (!q) return P; const u = q.t, k = u / LASTS[q.how], a = q.amp; if (k >= 1 || k < 0) return P;
  const rest = 1 - soft(k), up = Math.min(1, u / 0.05);
  switch (q.how) {
    case 'stoss': { const e = up * rest * a, w = e * Math.cos(u * 10); P.flat = up * Math.exp(-u * 11) * 0.3 * a; P.sink = -P.flat * 0.35; P.x = q.x * e * 0.2; P.z = q.z * e * 0.2; P.pitch = -q.x * w * 0.6; P.roll = q.z * w * 0.6; P.head = -q.x * e * 0.35; P.open = e * 0.9; P.fore = e * 0.5; break; }
    case 'feuer': { const e = Math.sin(Math.PI * Math.min(1, k * 1.05)) * a; P.hop = e * 0.09; P.open = e * 0.7; P.fore = e * 0.9; P.pitch = e * 0.18; P.head = e * 0.3; break; }
    case 'dorn': { // Die Füsse hängen fest, der Körper will weiter. Dann reisst er sich los
      const free = Math.max(0, (k - 0.58) / 0.42), hold = (free ? (1 - free) ** 2 : soft(Math.min(1, k / 0.34))) * a, tug = free ? 0 : Math.sin(u * 17) * hold; P.drag = hold * 0.2; P.x = -hold * 0.03; P.pitch = -hold * 0.42 + tug * 0.07 + Math.sin(Math.PI * free) * 0.24 * a; P.twist = tug * 0.16; P.fore = hold * 1.1 + tug * 0.3; P.head = hold * 0.25; P.sink = -hold * 0.03; P.hop = Math.sin(Math.PI * free) * 0.08 * a; break; }
    case 'kalt': { const e = up * rest * a, s = Math.sin(u * 30) * e * (1 - k); P.roll = s * 0.1; P.twist = -s * 0.12; P.pitch = -e * 0.16; P.head = -e * 0.3; P.fore = e * 0.85; P.open = -e * 0.35; P.sink = -e * 0.035; P.flat = e * 0.05; break; }
    case 'stampf': { const air = Math.min(1, k / 0.55), land = Math.max(0, k - 0.55) / 0.45, f = 4 * air * (1 - air) * a, e = land ? Math.sin(Math.PI * Math.min(1, land * 1.6 + 0.12)) * (1 - land) * a : 0; P.hop = f * 0.42; P.open = f * 1.1; P.fore = f * 0.5 + e * 0.4; P.roll = f * q.z * 0.25; P.flat = e * 0.3 - f * 0.06; P.sink = -e * 0.12; P.pitch = f * 0.15 - e * 0.35; P.head = -e * 0.3; break; }
    case 'seele': { // Er krümmt sich, dann zieht es etwas aus ihm heraus, zum Turm hin
      const curl = Math.sin(Math.PI * Math.min(1, k / 0.5)) * a, pull = k > 0.28 ? Math.sin(Math.PI * Math.min(1, (k - 0.28) / 0.62)) ** 2 * a : 0; P.sink = -curl * 0.06; P.pitch = -curl * 0.5 + q.x * pull * 0.3; P.head = -curl * 0.45 + pull * 0.6; P.fore = curl * 1.2 - pull * 0.7; P.open = -curl * 0.3 + pull * 0.35; P.flat = curl * 0.06 - pull * 0.13; P.x = -q.x * pull * 0.12; P.z = -q.z * pull * 0.12; P.roll = -q.z * pull * 0.3; break; }
  }
  return P;
}
/** Setzt alle Gelenke. Gibt zurück, wie hoch es ihn gerade vom Boden hebt. */
export function walk(m: CreepModel, q: Motion): number {
  const { J } = m, g = m.gait, { go, t, id } = q, ph = q.step, mid = Math.PI * g.stand, B = J.body, idle = 1 - go, breath = Math.sin(t * 2.2 + id) * 0.012, hit = q.hurt * q.hurt, f = flinch(q.struck), fire = q.fire ?? 0, limp = 1 - 0.75 * (q.stiff ?? 0), slap = Math.sin(t * 10.5 + id * 2.1), duck = Math.sin(t * 6.1 + id * 1.3); B.scale.set(1 + f.flat * 0.7, 1 - f.flat, 1 + f.flat * 0.7);
  if (m.fly) {
    // Flügel: schneller Schlag nach unten, langsam wieder hoch, die Spitzen hängen nach
    const beat = t * 9.5 + id * 1.7, w = beat + 0.4 * Math.sin(beat), power = (0.72 + 0.28 * Math.sin(t * 0.9 + id * 2.1)) * (0.45 + 0.55 * limp) + fire * 0.3, flap = Math.sin(w) * 0.85 * power, lag = Math.sin(w - 0.95) * 0.75 * power;
    B.position.set(f.x * 1.4, m.hipY - Math.sin(w - 0.5) * g.bob * power + f.sink * 2 - f.drag, f.z * 1.4); B.rotation.set(Math.max(-0.5, Math.min(0.5, -q.turn * 0.5)) + f.roll * 1.2 + fire * duck * 0.3, f.twist + fire * slap * 0.12, -0.16 * go + Math.sin(w - 0.9) * 0.05 + hit * 0.5 + f.pitch * 1.2);
    for (const [n, s] of [['R', 1], ['L', -1]] as const) { J['wing' + n].rotation.set(-s * (flap + 0.18 + f.open * 0.5), s * (-0.12 * Math.cos(w) - f.fore * 0.25), 0); J['tip' + n].rotation.set(-s * (lag - 0.1), 0, 0); J['leg' + n].rotation.z = -0.35 * go + Math.sin(w - 1.6 + s * 0.3) * 0.16 - f.drag * 3 + fire * slap * s * 0.35; }
    J.head.rotation.set(0, look(t, id) * 0.6 + fire * duck * 0.4, -B.rotation.z * 0.8 + Math.sin(w - 1.3) * 0.05 + f.head); J.tail.rotation.set(0, Math.sin(t * 2.6 + id) * 0.18, Math.sin(w - 1.8) * 0.16); return f.hop * 0.5;
  }
  // Rumpf: über dem stehenden Bein am höchsten beim Gehen, am tiefsten beim Rennen
  const run = g.stand < 0.5, two = Math.cos(2 * (ph - mid)), side = Math.sin(ph - mid + Math.PI / 2), four = m.legs.length > 2, bob = (four ? Math.cos(ph - mid - Math.PI * 0.55) : run ? -two : two) * g.bob * go * limp + f.sink, calm = four ? 0.55 : 1;
  B.position.set(f.x, m.hipY + bob - (run ? 0.02 * go : 0) + breath * idle, side * g.sway * go + f.z); const pitch = -g.lean * go - Math.cos(ph - mid) * g.rock * go + (four ? 0 : two * 0.025 * go) + hit * 0.42 + f.pitch * calm;
  B.rotation.set(-side * g.roll * go - Math.max(-0.3, Math.min(0.3, q.turn * 0.22)) + f.roll + fire * slap * (four ? 0.2 : 0.07), Math.cos(ph) * g.twist * -0.5 * go * limp + f.twist + fire * duck * 0.26 * calm, pitch);
  if (J.chest) { J.chest.rotation.set(side * g.roll * 0.45 * go, Math.cos(ph) * g.twist * go * limp, Math.sin(2 * ph - 0.5) * 0.025 * go + breath * 2 * idle); }
  if (J.rump) J.rump.rotation.z = Math.cos(ph - mid) * 0.3 * go; if (J.jaw) J.jaw.rotation.z = -0.12 - Math.max(0, Math.sin(t * 5 + id)) * 0.18 * go - hit * 0.4;
  if (J.belly) { const w = Math.sin(2 * ph - 1.1) * 0.035 * go; J.belly.scale.set(1 + w, 1 - w * 1.2 + breath, 1 + w * 0.6); J.belly.position.y = 0.02 - w * 0.6; }
  J.head.rotation.set(side * g.roll * 0.6 * go, -B.rotation.y * 0.8 - (J.chest?.rotation.y ?? 0) * 0.7 + look(t, id) * (0.35 + 0.4 * idle) * limp - fire * duck * 0.45, -pitch * 0.75 + Math.sin(2 * ph - 0.9) * 0.05 * go + hit * 0.35 + f.head - fire * 0.22 - (1 - limp) * 0.2);
  for (const [n, s] of [['R', 1], ['L', -1]] as const) {
    const a = J['arm' + n], e = J['ear' + n]; if (a) a.rotation.set(s * (-0.08 - hit * 0.6 - f.open + fire * (0.12 + 0.34 * slap * s) + (1 - limp) * 0.22), 0, (-Math.cos(ph - 0.25) * s * (run ? 0.75 : 0.5) * go * (1 - 0.7 * fire) + 0.12 * go) * limp + Math.sin(t * 1.7 + id + s) * 0.05 * idle + hit * 0.5 + f.fore + fire * (0.75 + 0.6 * slap * s) + (1 - limp) * 0.45);
    if (e) e.rotation.set(s * Math.sin(2 * ph - 1.4) * -0.16 * go, 0, Math.sin(2 * ph - 1.2) * 0.12 * go + (Math.sin(t * 1.3 + id * 3 + s) > 0.93 ? 0.25 : 0));
  }
  if (J.tail) { J.tail.rotation.set(0, Math.sin(ph - 0.8) * 0.3 * go + Math.sin(t * 1.9 + id) * 0.25 * idle - q.turn * 0.25, Math.sin(2 * ph - 0.8) * 0.12 * go + (four ? -0.15 * go : 0)); J.tail2.rotation.set(0, Math.sin(ph - 1.8) * 0.45 * go + Math.sin(t * 1.9 + id - 0.9) * 0.35 * idle - q.turn * 0.35, Math.sin(2 * ph - 1.9) * 0.2 * go); }
  if (J.hat) { J.hat.rotation.z = Math.sin(2 * ph - 0.9) * 0.1 * go + 0.1 * go; J.hat2.rotation.set(Math.sin(ph - 1.2) * 0.3 * go, 0, Math.sin(2 * ph - 1.7) * 0.35 * go + 0.25 * go); }
  if (J.cape) J.cape.rotation.z = -0.16 * go + Math.sin(ph * 2 - 1.2) * 0.05 * go + Math.sin(t * 1.6) * 0.03;
  for (const l of m.legs) {
    const u = frac((ph + l.phase) / TAU), A = g.reach * go, high = g.lift * (1 + fire * 0.5) * (0.55 + 0.45 * limp); let x: number, y = 0, toe: number;
    if (u < g.stand) { const k = u / g.stand, off = Math.max(0, (k - 0.68) / 0.32); x = A * (1 - 2 * k); toe = k < 0.18 ? 0.4 * (1 - k / 0.18) : -0.75 * off; y = l.r * 0.55 * off; }                      // steht, rollt ab
    else { const k = (u - g.stand) / (1 - g.stand); x = -A + 2 * A * soft(k); y = high * Math.sin(Math.PI * Math.min(1, k * 1.08) ** 0.85) + l.r * 0.55 * (1 - k); toe = -0.75 + 1.15 * soft(k); }           // schwingt nach vorn
    y *= go; toe *= go; const hy = l.y + bob, dy = l.a + y - hy, dx = x - f.x - f.drag * (1 - 0.35 * (l.phase ? 1 : 0)) - (B.rotation.z - f.pitch * calm) * 0.1, D = Math.min(2 * l.l - 0.002, Math.hypot(dx, dy)), aim = Math.atan2(dx, -dy), k1 = Math.acos(Math.min(1, D / (2 * l.l)));
    l.hip.position.set(l.x + f.x, hy, l.z + side * g.sway * 0.5 * go + f.z); l.hip.rotation.z = aim + l.bend * k1; l.knee.rotation.z = -2 * l.bend * k1; l.foot.rotation.z = -(aim - l.bend * k1) + toe;
  }
  return f.hop;
}
/** Unregelmässiges Umherschauen. */
const look = (t: number, id: number) => Math.sin(t * 0.83 + id * 1.7) * Math.sin(t * 0.37 + id * 2.9);
