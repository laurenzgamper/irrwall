// Bauten für Karten nach echten Orten: Bürgerhäuser, Riegelhäuser, Stadtkirche, Stadttore, Wahrzeichen der Stadtteile und Ortsschilder.
// Alles ist schematisch. Ein ganzes Quartier landet in einem einzigen Netz je Material, siehe `Quarter`.
import * as THREE from 'three';
import * as P from './paint.ts';
import { Kit, box, cyl, cone, ball } from './models.ts';
import type { Mat } from './models.ts';

type V3 = [number, number, number];
const WALLS = [0xf6e8cc, 0xf0d6a8, 0xe9bf96, 0xf3dfd0, 0xdfe8dc, 0xe6a878, 0xe8c25e, 0xd9e2ea], TILES = [0xc8603c, 0xb04e34, 0xa8583c, 0xd07048], BEAM = 0x8c3a22;
/** Giebel: ein Dreieck in der Breite, ausgezogen in die Tiefe. */
const gable = (w: number, h: number, d: number) => { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };
/** Satteldach mit dem First entlang Z. */
function saddle(k: Kit, w: number, d: number, y: number, rh: number, tile: number, over = 0.13) {
  const a = Math.atan2(rh, w / 2), l = Math.hypot(rh, w / 2) + over; for (const s of [-1, 1]) k.add('roof', box(l, 0.07, d + over * 2), tile, [s * (w / 4 + over * 0.36), y + rh / 2 - over * 0.36, 0], [0, 0, -s * a], 1, 1.4);
  k.add('roof', cyl(0.05, 0.05, d + over * 2, 6), tile, [0, y + rh + 0.03, 0], [Math.PI / 2, 0, 0]);
}
/** Fenster auf einer Seite: Rahmen, Glas, Läden. `q` dreht um die Hochachse. */
function pane(k: Kit, p: V3, q: number, lit: boolean, shut: number, s = 1) {
  const c = Math.cos(q), n = Math.sin(q), at = (x: number, y: number, z: number): V3 => [p[0] + (x * c + z * n) * s, p[1] + y * s, p[2] + (z * c - x * n) * s];
  k.add('skin', new THREE.BoxGeometry(0.17, 0.23, 0.03), 0xfffaf0, at(0, 0, 0), [0, q, 0], s); if (lit) k.add('glow', new THREE.BoxGeometry(0.12, 0.18, 0.03), 0xffc870, at(0, 0, 0.012), [0, q, 0], s, 1, 0.95); else k.add('skin', new THREE.BoxGeometry(0.12, 0.18, 0.03), 0x3a5270, at(0, 0, 0.012), [0, q, 0], s);
  if (shut) for (const e of [-1, 1]) k.add('wood', new THREE.BoxGeometry(0.075, 0.23, 0.025), shut, at(e * 0.13, 0, 0.012), [0, q, 0], s);
}
interface House { w?: number; d?: number; h?: number; wall?: number; tile?: number; timber?: boolean; rh?: number; lite?: boolean }
/** Bürgerhaus mit Giebel nach vorne. Riegelhäuser zeigen ihr Gebälk. */
export function house(seed: number, o: House = {}): Kit {
  const k = new Kit(), r = P.rnd(seed * 31 + 7), w = o.w ?? 0.86 + r() * 0.34, d = o.d ?? 0.95 + r() * 0.35, h = o.h ?? 0.8 + r() * 0.5, rh = o.rh ?? w * (0.62 + r() * 0.3), wall = o.wall ?? WALLS[(r() * WALLS.length) | 0], tile = o.tile ?? TILES[(r() * TILES.length) | 0], timber = o.timber ?? r() < 0.45, shut = [0x3f7a50, 0x2f6a8a, 0x9a3a2c, 0x5a4a3a][(r() * 4) | 0], face = d / 2, side = w / 2;
  if (o.lite) {
    k.add('skin', new THREE.BoxGeometry(w, h + 0.4, d), wall, [0, h / 2 - 0.16, 0]); k.add('skin', gable(w - 0.02, rh, d - 0.02), wall, [0, h + 0.03, 0]); const a = Math.atan2(rh, w / 2), l = Math.hypot(rh, w / 2) + 0.13; for (const s of [-1, 1]) k.add('roof', new THREE.BoxGeometry(l, 0.07, d + 0.24), tile, [s * (w / 4 + 0.045), h + 0.03 + rh / 2 - 0.045, 0], [0, 0, -s * a], 1, 1.4);
    if (timber) { for (const y of [h * 0.5, h + 0.02]) k.add('wood', new THREE.BoxGeometry(w + 0.03, 0.055, d + 0.03), BEAM, [0, y, 0]); for (const x of [-0.5, -0.17, 0.17, 0.5]) k.add('wood', new THREE.BoxGeometry(0.05, h, 0.04), BEAM, [x * w * 0.96, h / 2, face]); }
    const win = (x: number, y: number, z: number, q: number) => { const lit = r() < 0.4; k.add(lit ? 'glow' : 'skin', new THREE.BoxGeometry(0.17, 0.22, 0.03), lit ? 0xffc870 : 0x3a5270, [x, y, z], [0, q, 0], 1, 1, lit ? 0.9 : 1); }; for (const y of [0.3, 0.76]) { for (const x of [-0.24, 0.24]) win(x * w, h * y + 0.06, face, 0); for (const s of [-1, 1]) for (const z of [-0.22, 0.22]) win(s * side, h * y + 0.06, z * d, Math.PI / 2); } k.add('stone', new THREE.BoxGeometry(0.13, 0.34, 0.13), 0xc08a70, [side * 0.45, h + rh * 0.78, -d * 0.2]); return k;
  }
  k.add('stone', box(w + 0.05, 0.16, d + 0.05), 0xd8cfc4, [0, 0.07, 0]); k.add('skin', box(w, h, d), wall, [0, h / 2 + 0.04, 0]); k.add('skin', gable(w - 0.02, rh, d - 0.02), wall, [0, h + 0.03, 0]); saddle(k, w, d, h + 0.03, rh, tile);
  if (timber) {
    const B = (g: [number, number, number], p: V3, z = 0) => k.add('wood', new THREE.BoxGeometry(...g), BEAM, p, [0, 0, z], 1, 0.5);
    for (const y of [h * 0.5, h + 0.02]) { B([w + 0.03, 0.055, 0.04], [0, y, face]); for (const s of [-1, 1]) B([0.04, 0.055, d + 0.03], [s * side, y, 0]); }
    for (const x of [-0.5, -0.17, 0.17, 0.5]) B([0.05, h, 0.04], [x * w * 0.96, h / 2, face]); for (const s of [-1, 1]) for (const z of [-0.48, 0, 0.48]) B([0.04, h, 0.05], [s * side, h / 2, z * d]);
    for (const s of [-1, 1]) { B([0.045, h * 0.62, 0.035], [s * w * 0.33, h * 0.75, face], s * 0.62); B([0.05, rh * 0.72, 0.035], [s * w * 0.17, h + rh * 0.36, face - 0.005], s * 0.5); } B([0.05, rh * 0.86, 0.04], [0, h + rh * 0.43, face - 0.005]);
  }
  const cols = w > 1.02 ? [-0.31, 0, 0.31] : [-0.23, 0.23]; for (const y of [0.3, 0.76]) for (const x of cols) if (!(y === 0.3 && x === cols[0])) pane(k, [x * w, h * y + 0.06, face], 0, r() < 0.42, timber ? 0 : shut); for (const s of [-1, 1]) for (const y of [0.3, 0.76]) for (const z of [-0.24, 0.24]) pane(k, [s * side, h * y + 0.06, z * d], s * Math.PI / 2, r() < 0.35, 0);
  if (!timber) pane(k, [0, h + rh * 0.3, face - 0.01], 0, r() < 0.5, 0, 0.85); k.add('wood', box(0.17, 0.32, 0.04), 0x7a4a2a, [cols[0] * w, 0.2, face + 0.01], [0, 0, 0], 1, 0.6);
  k.add('stone', box(0.13, 0.34, 0.13), 0xc08a70, [side * 0.45, h + rh * 0.78, -d * 0.2]); k.add('stone', box(0.17, 0.05, 0.17), 0xe8ded0, [side * 0.45, h + rh * 0.78 + 0.18, -d * 0.2]); return k;
}
/** Turm mit barocker Haube, Zifferblatt und Wasserspeiern in Drachenform. */
function steeple(k: Kit, x: number, z: number, h: number, clock: boolean, hood = 0x5f9a86) {
  const st = 0xfaf0da, w = 0.74, S = (g: THREE.BufferGeometry, p: V3, c = st) => k.add('skin', g, c, [x + p[0], p[1], z + p[2]], [0, 0, 0], 1, 0.8);
  S(box(w + 0.1, 0.3, w + 0.1), [0, 0.15, 0], 0xcfc4b4); S(box(w, h, w), [0, h / 2, 0]); for (const y of [0.36, 0.66, 0.97]) S(box(w + 0.07, 0.06, w + 0.07), [0, h * y, 0], 0xd2c4aa); for (const a of [-1, 1]) for (const b of [-1, 1]) S(box(0.1, h * 0.97, 0.1), [a * w * 0.5, h * 0.485, b * w * 0.5], 0xd8cbb2);
  for (const q of [0, 1, 2, 3]) {
    const a = q * Math.PI / 2, s = Math.sin(a), c = Math.cos(a), f = w / 2 + 0.012, at = (u: number, y: number, v = 0): V3 => [x + s * (f + v) + c * u, y, z + c * (f + v) - s * u];
    for (const u of [-0.12, 0.12]) { k.add('skin', new THREE.BoxGeometry(0.13, 0.36, 0.02), 0x2c3448, at(u, h * 0.8), [0, a, 0]); k.add('skin', new THREE.CylinderGeometry(0.065, 0.065, 0.02, 10), 0x2c3448, at(u, h * 0.8 + 0.18), [Math.PI / 2, 0, -a]); } k.add('skin', new THREE.BoxGeometry(0.08, 0.26, 0.02), 0x2c3448, at(0, h * 0.5), [0, a, 0]);
    if (clock) { const g = (rr: number, d: number, m: Mat, cc: number, lit = 1) => k.add(m, new THREE.CylinderGeometry(rr, rr, 0.03, 22).rotateX(Math.PI / 2), cc, at(0, h * 0.63, d), [0, a, 0], 1, 1, lit); g(0.25, 0.01, 'metal', 0xffc848); g(0.21, 0.02, 'skin', 0x24345c); k.add('glow', new THREE.BoxGeometry(0.022, 0.16, 0.02), 0xffe08a, at(0.03, h * 0.63 + 0.05, 0.045), [0, a, -0.4]); k.add('glow', new THREE.BoxGeometry(0.022, 0.12, 0.02), 0xffe08a, at(-0.04, h * 0.63 - 0.01, 0.045), [0, a, 1.2]); }
  }
  if (clock) for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = Math.atan2(a, b); k.add('metal', cone(0.055, 0.34, 6), 0x6fae98, [x + a * (w / 2 + 0.13), h * 0.955, z + b * (w / 2 + 0.13)], [Math.PI / 2 - 0.25, q, 0]); k.add('metal', ball(0.06, 8, 6), 0x6fae98, [x + a * (w / 2 + 0.2), h * 0.945, z + b * (w / 2 + 0.2)], [0, q, 0], [0.8, 0.8, 1.4]); }
  // Haube: geschweift, mit Laterne und Spitze
  const H: [number, number][] = [[w * 0.8, 0], [w * 0.74, 0.1], [w * 0.55, 0.26], [w * 0.47, 0.42], [w * 0.5, 0.56], [w * 0.42, 0.72], [w * 0.24, 0.86], [w * 0.17, 0.98], [w * 0.2, 1.08], [w * 0.12, 1.24], [w * 0.05, 1.6], [0.001, 2.0]];
  k.add('roof', new THREE.LatheGeometry(H.map(([a, b]) => new THREE.Vector2(a, b)), 8), hood, [x, h, z], [0, Math.PI / 8, 0], 1, 2, 1.1); k.add('metal', ball(0.06, 10, 8), 0xffd050, [x, h + 2.02, z]); k.add('metal', box(0.025, 0.26, 0.025), 0xffd050, [x, h + 2.2, z]); k.add('metal', box(0.15, 0.025, 0.025), 0xffd050, [x, h + 2.23, z]);
}
/** Die Stadtkirche: Langhaus nach Westen, Chor nach Osten, zwei Türme daneben. Der südliche ist höher. */
export function minster(): Kit {
  const k = new Kit(), st = 0xfaf0dc, w = 1.5, l = 2.7, h = 1.25, rh = 1.15, nave = new Kit(); nave.add('skin', box(w, h, l), st, [0, h / 2, 0]); nave.add('skin', gable(w - 0.02, rh, l - 0.04), st, [0, h, 0]); saddle(nave, w, l, h, rh, 0xb4553a, 0.14);
  put(k, nave, -0.55, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = -1.68 + i * 0.52, z = s * (w / 2 + 0.01); k.add('skin', box(0.1, 1.1, 0.16), 0xe6d8bc, [x - 0.26, 0.55, s * (w / 2 + 0.07)]); k.add('skin', new THREE.BoxGeometry(0.24, 0.7, 0.02), 0xfffaf0, [x, 0.66, z]); k.add('glow', new THREE.BoxGeometry(0.17, 0.62, 0.03), [0x4a8ad8, 0xd86a4a, 0xf0b840, 0x5ab88a, 0x9a6ad8][i], [x, 0.64, z], [0, 0, 0], 1, 1, 0.8); k.add('glow', cyl(0.085, 0.085, 0.03, 10), 0xffe0a0, [x, 0.97, z], [Math.PI / 2, 0, 0], 1, 1, 0.8); }
  k.add('wood', box(0.05, 0.62, 0.46), 0x7a4426, [-1.92, 0.31, 0], [0, 0, 0], 1, 0.6); k.add('metal', cyl(0.27, 0.27, 0.05, 20), 0xffd050, [-1.92, 1.25, 0], [0, 0, Math.PI / 2]); k.add('glow', cyl(0.22, 0.22, 0.07, 20), 0x6ab0f0, [-1.92, 1.25, 0], [0, 0, Math.PI / 2], 1, 1, 0.8);
  k.add('skin', cyl(0.62, 0.66, 1.15, 8), st, [1.12, 0.58, 0], [0, Math.PI / 8, 0]); k.add('roof', cone(0.8, 0.85, 8), 0xb4553a, [1.12, 1.56, 0], [0, Math.PI / 8, 0], 1, 1.4); for (const a of [-0.6, 0, 0.6]) k.add('glow', new THREE.BoxGeometry(0.15, 0.55, 0.03), 0xf0b060, [1.12 + Math.cos(a) * 0.61, 0.66, Math.sin(a) * 0.61], [0, Math.PI / 2 - a, 0], 1, 1, 0.8);
  steeple(k, 0.2, -0.98, 2.95, false); steeple(k, 0.95, 0.98, 3.35, true); return k;
}
/** Stadttor: zwei Pfeiler, darüber ein Stockwerk mit Dach. Die Gasse führt entlang X darunter hindurch. */
export function gatehouse(seed: number): Kit {
  const k = new Kit(), st = 0xe8dcc6; for (const s of [-1, 1]) { k.add('skin', box(0.62, 1.35, 0.5), st, [0, 0.67, s * 1.62]); k.add('stone', box(0.7, 0.14, 0.58), 0xcabfae, [0, 0.07, s * 1.62]); } k.add('stone', box(0.6, 0.2, 2.8), 0xdccfb8, [0, 1.4, 0], [0, 0, 0], 1, 1.2);
  const top = new Kit(); top.add('skin', box(0.72, 0.62, 3.8), 0xf4e4c4, [0, 1.78, 0]); top.add('skin', gable(0.7, 0.62, 3.76), 0xf4e4c4, [0, 2.08, 0]); saddle(top, 0.74, 3.8, 2.08, 0.64, 0xb04e34, 0.12); for (const s of [-1, 1]) { for (const y of [1.5, 2.08]) top.add('wood', new THREE.BoxGeometry(0.04, 0.06, 3.8), BEAM, [s * 0.36, y, 0]); for (let i = 0; i < 8; i++) top.add('wood', new THREE.BoxGeometry(0.04, 0.6, 0.06), BEAM, [s * 0.36, 1.79, -1.85 + i * 0.53]); for (const z of [-1.05, 0, 1.05]) pane(top, [s * 0.365, 1.8, z], s * Math.PI / 2, (z + seed) > 0, 0, 1.05); } put(k, top, 0, 0, 0, 0);
  // Wappen: ein heller Schild mit rotem Schrägbalken, frei erfunden
  for (const s of [-1, 1]) { k.add('skin', box(0.04, 0.34, 0.3), 0xf8f4ea, [s * 0.33, 1.38, 0]); k.add('skin', box(0.05, 0.36, 0.07), 0xd0342c, [s * 0.335, 1.38, 0], [0.7, 0, 0]); } return k;
}
/** Maschinenfabrik: Backstein, Sheddach, zwei Kamine. */
export function factory(): Kit {
  const k = new Kit(), br = 0xb8583c; k.add('stone', box(3.0, 1.1, 1.7), br, [0, 0.55, 0], [0, 0, 0], 1, 1.8); k.add('stone', box(3.08, 0.1, 1.78), 0xe0cdb8, [0, 1.1, 0]);
  for (let i = 0; i < 4; i++) { const x = -1.12 + i * 0.75, s = new THREE.Shape([new THREE.Vector2(-0.36, 0), new THREE.Vector2(0.36, 0), new THREE.Vector2(0.36, 0.5)]), g = new THREE.ExtrudeGeometry(s, { depth: 1.66, bevelEnabled: false }); g.translate(0, 0, -0.83); k.add('roof', g, 0x7a7484, [x, 1.14, 0], [0, 0, 0], 1, 0.8); k.add('glow', new THREE.BoxGeometry(0.02, 0.36, 1.4), 0xffd890, [x + 0.365, 1.38, 0], [0, 0, 0], 1, 1, 0.75); for (const y of [0.55]) { k.add('skin', new THREE.BoxGeometry(0.42, 0.52, 0.03), 0xf6ead8, [x, y, 0.86]); k.add(i % 2 ? 'glow' : 'skin', new THREE.BoxGeometry(0.35, 0.44, 0.04), i % 2 ? 0xffc870 : 0x44607c, [x, y, 0.862], [0, 0, 0], 1, 1, i % 2 ? 0.85 : 1); k.add('skin', new THREE.BoxGeometry(0.03, 0.44, 0.05), 0xf6ead8, [x, y, 0.864]); } }
  for (const [x, z, h] of [[-1.9, -0.3, 3.4], [1.85, -0.5, 2.7]] as const) { k.add('stone', box(0.55, 0.4, 0.55), 0xa04a34, [x, 0.2, z]); k.add('stone', cyl(0.14, 0.24, h, 10), br, [x, h / 2, z], [0, 0, 0], 1, 1.6); k.add('stone', cyl(0.19, 0.16, 0.16, 10), 0xe0cdb8, [x, h, z]); k.add('skin', cyl(0.215, 0.225, 0.09, 10), 0xf4efe6, [x, h * 0.42, z]); }
  for (const x of [0.6, 0.95, 1.3]) k.add('wood', box(0.26, 0.24, 0.26), 0xc89058, [x - 0.2, 0.12, 1.15 + (x % 0.3)], [0, x * 3, 0], 1, 0.6); return k;
}
/** Schlösschen mit Treppengiebel. */
export function manor(): Kit {
  const k = new Kit(), wall = 0xf6ecd8, w = 1.5, h = 1.35, d = 1.8, rh = 1.25; k.add('skin', box(w, h, d), wall, [0, h / 2, 0]); saddle(k, w - 0.08, d - 0.2, h, rh, 0x9a4a34, 0.06);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const u = 1 - i / 6; k.add('skin', box(w * u + 0.08, rh / 6 + 0.1, 0.16), wall, [0, h + (i + 0.5) * (rh / 6) + 0.06, s * d * 0.5]); k.add('roof', box(w * u + 0.14, 0.05, 0.22), 0x9a4a34, [0, h + (i + 1) * (rh / 6) + 0.1, s * d * 0.5]); }
  for (const y of [0.4, 0.98]) for (const x of [-0.5, 0, 0.5]) if (y > 0.5 || x) pane(k, [x, y, d / 2 + 0.01], 0, (x * 3 + y * 7) % 2 < 1, 0xa83a2c, 1.25); pane(k, [0, h + 0.45, d / 2 + 0.09], 0, true, 0xa83a2c, 1.1); for (const s of [-1, 1]) for (const y of [0.4, 0.98]) for (const z of [-0.55, 0, 0.55]) pane(k, [s * w / 2, y, z], s * Math.PI / 2, (z + y) % 1 > 0.4, 0xa83a2c, 1.15);
  k.add('wood', box(0.34, 0.56, 0.05), 0x7a4426, [0, 0.28, d / 2 + 0.02], [0, 0, 0], 1, 0.6); k.add('stone', box(0.6, 0.1, 0.3), 0xd8cfc4, [0, 0.05, d / 2 + 0.16]);
  k.add('stone', cyl(0.34, 0.36, 2.1, 10), wall, [0.95, 1.05, -0.4]); k.add('roof', cone(0.48, 1.0, 10), 0x9a4a34, [0.95, 2.58, -0.4], [0, 0, 0], 1, 1.4); for (const y of [0.9, 1.6]) pane(k, [0.95, y, -0.05], 0, true, 0, 0.9); return k;
}
/** Dorfkirche mit Käsbissen, dem steilen Satteldach auf dem Turm. */
export function chapel(): Kit {
  const k = new Kit(), st = 0xf6eede, nave = new Kit(); nave.add('skin', box(1.05, 0.85, 1.7), st, [0, 0.42, 0]); nave.add('skin', gable(1.03, 0.85, 1.66), st, [0, 0.85, 0]); saddle(nave, 1.05, 1.7, 0.85, 0.86, 0xb8583c); put(k, nave, 0.35, 0, 0, Math.PI / 2);
  k.add('skin', box(0.66, 2.3, 0.66), st, [-0.86, 1.15, 0]); const cap = new Kit(); cap.add('skin', gable(0.64, 0.8, 0.62), st, [0, 2.3, 0]); saddle(cap, 0.66, 0.66, 2.3, 0.82, 0xb8583c, 0.1); put(k, cap, -0.86, 0, 0, 0);
  k.add('metal', cyl(0.2, 0.2, 0.04, 18), 0xffc848, [-0.86, 1.95, 0.34], [Math.PI / 2, 0, 0]); k.add('skin', cyl(0.165, 0.165, 0.06, 18), 0x24345c, [-0.86, 1.95, 0.34], [Math.PI / 2, 0, 0]); k.add('glow', new THREE.BoxGeometry(0.02, 0.13, 0.02), 0xffe08a, [-0.86, 2.0, 0.375]); k.add('glow', new THREE.BoxGeometry(0.1, 0.02, 0.02), 0xffe08a, [-0.82, 1.95, 0.375]); for (const u of [-0.12, 0.12]) k.add('skin', new THREE.BoxGeometry(0.1, 0.26, 0.02), 0x2c3448, [-0.86 + u, 1.5, 0.335]);
  for (const x of [-0.15, 0.3, 0.75]) { k.add('skin', new THREE.BoxGeometry(0.2, 0.46, 0.02), 0xffffff, [x, 0.5, 0.53]); k.add('glow', new THREE.BoxGeometry(0.14, 0.4, 0.03), 0xf0b850, [x, 0.5, 0.532], [0, 0, 0], 1, 1, 0.8); } return k;
}
/** Wasserschloss: Wohnturm und angebautes Riegelhaus. */
export function castle(): Kit {
  const k = new Kit(), st = 0xe4dac8, top = new Kit(); k.add('skin', box(1.15, 2.2, 1.15), 0xf4e8d0, [-0.6, 1.1, 0]); for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 6; i++) k.add('stone', box(0.2 + (i % 2) * 0.1, 0.3, 0.2 + ((i + 1) % 2) * 0.1), 0xe8dcc8, [-0.6 + a * 0.52, 0.2 + i * 0.36, b * 0.52], [0, 0, 0], 1, 0.6); top.add('skin', gable(1.13, 0.85, 1.1), 0xf2e4c8, [0, 2.2, 0]); saddle(top, 1.15, 1.15, 2.2, 0.86, 0xa04c34, 0.16); put(k, top, -0.6, 0, 0, Math.PI / 2); for (const y of [0.8, 1.4, 1.95]) for (const x of [-0.85, -0.35]) if (y > 1 || x < -0.5) pane(k, [x, y, 0.58], 0, (x + y) % 0.7 < 0.4, y > 1.8 ? 0xa83a2c : 0, 1.05);
  put(k, house(77, { w: 1.2, d: 1.5, h: 1.05, timber: true, wall: 0xf8ecd4, tile: 0xa04c34 }), 0.65, 0, 0.05, 0); for (const [x, z] of [[-1.35, 0.95], [1.5, 1.0]] as const) { k.add('stone', cyl(0.28, 0.3, 0.95, 9), st, [x, 0.47, z]); k.add('roof', cone(0.4, 0.6, 9), 0xa04c34, [x, 1.24, z], [0, 0, 0], 1, 1.4); } k.add('stone', box(2.3, 0.42, 0.14), st, [0.08, 0.21, 1.05], [0, 0, 0], 1, 1.2); return k;
}
/** Bauernhof: Riegelhaus mit Scheune, Miststock und Heuballen. */
export function farm(): Kit {
  const k = new Kit(); put(k, house(41, { w: 1.5, d: 1.7, h: 0.95, rh: 1.15, timber: true, wall: 0xfaf0dc, tile: 0xa8583c }), -0.7, 0, 0, 0); const barn = new Kit(); barn.add('wood', box(1.2, 0.95, 1.9), 0xb07a4a, [0, 0.47, 0], [0, 0, 0], 1, 1.4); barn.add('wood', gable(1.18, 0.8, 1.86), 0xa06c40, [0, 0.95, 0]); saddle(barn, 1.2, 1.9, 0.95, 0.82, 0x9a5038, 0.2); barn.add('wood', box(0.62, 0.72, 0.05), 0x6a3a22, [0, 0.36, 0.96], [0, 0, 0], 1, 0.7); put(k, barn, 0.95, 0, -0.1, 0);
  for (const [x, z, q] of [[1.85, 0.9, 0.3], [2.1, 0.45, 1.2], [1.55, 1.25, 2]] as const) k.add('hide', cyl(0.2, 0.2, 0.3, 12), 0xf0c84e, [x, 0.2, z], [Math.PI / 2, 0, q]); for (let i = 0; i < 9; i++) k.add('wood', box(0.05, 0.3, 0.05), 0xc89a62, [-1.7 + i * 0.28, 0.15, 1.45]); k.add('wood', box(2.35, 0.05, 0.04), 0xc89a62, [-0.58, 0.22, 1.45]); return k;
}
/** Aussichtsturm aus Stahl, wie er auf den Hügeln ringsum steht. */
export function lookout(): Kit {
  const k = new Kit(), c = 0x9aa8b8, h = 3.4; for (const a of [-1, 1]) for (const b of [-1, 1]) k.add('metal', cyl(0.035, 0.05, h, 6), c, [a * 0.33, h / 2, b * 0.33], [b * -0.075, 0, a * 0.075]);
  for (let i = 0; i < 4; i++) { const y = 0.45 + i * 0.75, w = 0.44 - i * 0.055; for (const s of [-1, 1]) { k.add('metal', box(w * 2, 0.035, 0.035), c, [0, y, s * w]); k.add('metal', box(0.035, 0.035, w * 2), c, [s * w, y, 0]); for (const e of [-1, 1]) { k.add('metal', box(0.025, 0.95, 0.025), 0x7f8c9c, [0, y + 0.36, s * w], [0, 0, e * 0.78]); k.add('metal', box(0.025, 0.95, 0.025), 0x7f8c9c, [s * w, y + 0.36, 0], [e * 0.78, 0, 0]); } } }
  k.add('wood', box(1.05, 0.08, 1.05), 0xc08a58, [0, h, 0]); for (const s of [-1, 1]) for (const y of [0.18, 0.34]) { k.add('metal', box(1.05, 0.03, 0.03), c, [0, h + y, s * 0.5]); k.add('metal', box(0.03, 0.03, 1.05), c, [s * 0.5, h + y, 0]); } for (const a of [-1, 1]) for (const b of [-1, 1]) k.add('metal', box(0.04, 0.95, 0.04), c, [a * 0.48, h + 0.47, b * 0.48]); k.add('roof', cone(0.85, 0.5, 4), 0xb04e34, [0, h + 1.2, 0], [0, Math.PI / 4, 0]); return k;
}
/** Reihe Rebstöcke entlang X. */
export function vines(n: number, seed: number): Kit { const k = new Kit(), r = P.rnd(seed); for (let i = 0; i < n; i++) { const x = (i - n / 2) * 0.42; k.add('wood', box(0.035, 0.5, 0.035), 0x9a7048, [x, 0.25, 0]); k.add('hide', ball(0.16, 7, 5), [0x6fa83a, 0x8cc044, 0xc8a83a][(r() * 3) | 0], [x, 0.36, 0], [0, 0, 0], [1.25, 0.8 + r() * 0.3, 0.75]); if (r() < 0.6) k.add('skin', ball(0.05, 6, 5), 0x5a3a8c, [x + 0.05, 0.25, 0.11]); } k.add('wood', box(n * 0.42, 0.02, 0.02), 0x9a7048, [-0.2, 0.42, 0]); return k; }
/** Stadtmauer im Bogen von Winkel `a` bis `b`. */
export function rampart(r: number, a: number, b: number): Kit { const k = new Kit(), n = Math.round((r * Math.abs(b - a)) / 0.42), q = P.rnd(5); for (let i = 0; i < n; i++) { const t = a + ((i + 0.5) / n) * (b - a); k.add('stone', box(0.45, 0.42 + q() * 0.05, 0.24), 0xe2d6c0, [Math.cos(t) * r, 0.2, Math.sin(t) * r], [0, Math.PI / 2 - t, 0], 1, 0.6); if (i % 2) k.add('stone', box(0.2, 0.14, 0.24), 0xe2d6c0, [Math.cos(t) * r, 0.48, Math.sin(t) * r], [0, Math.PI / 2 - t, 0], 1, 0.6); } return k; }

/** Stellt einen Bau in einen grösseren. */
export function put(to: Kit, from: Kit, x: number, y: number, z: number, ry = 0, s = 1) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
  for (const [mat, l] of from.parts) { if (!to.parts.has(mat)) to.parts.set(mat, []); for (const g of l) to.parts.get(mat)!.push(g.clone().applyMatrix4(m)); }
}
/** Ortsschild: Holzbrett auf zwei Pfosten, leicht zur Kamera geneigt. */
export function placard(text: string, h = 0.62, post = 1.0): THREE.Group {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, font = '900 92px Cinzel, "Alegreya Sans", serif'; g.font = font; const w = Math.ceil(g.measureText(text).width) + 84; c.width = w; c.height = 150; g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillStyle = '#4a2a16'; g.fillRect(0, 0, w, 150); const r = P.rnd(text.length * 7 + text.charCodeAt(0)); for (let i = 0; i < 46; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(24,10,4,.35)' : 'rgba(190,130,80,.22)'; g.lineWidth = 1 + r() * 3; const y = r() * 150; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 14 - 7, w * 0.6, y + r() * 14 - 7, w, y + r() * 10 - 5); g.stroke(); }
  g.strokeStyle = '#e8b850'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, 132); g.fillStyle = 'rgba(20,8,2,.8)'; g.fillText(text, w / 2 + 3, 82); g.fillStyle = '#ffeec2'; g.fillText(text, w / 2, 78);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const wide = (h * w) / 150, k = new Kit(); for (const s of [-1, 1]) k.add('wood', cyl(0.045, 0.06, post + h * 0.7, 7), 0xa86c40, [s * wide * 0.36, (post + h * 0.7) / 2, -0.07], [0, 0, 0], 1, 0.6); k.add('wood', box(wide + 0.1, h + 0.1, 0.07), 0x8a5230, [0, post + h / 2, -0.02], [-0.3, 0, 0], 1, 0.8);
  const o = k.build(), face = new THREE.Mesh(new THREE.PlaneGeometry(wide, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.28 })); face.position.set(0, post + h / 2 + 0.016, 0.036); face.rotation.x = -0.3; o.add(face); o.userData.wide = wide; return o;
}

// ---------- Die Stadt ringsum ----------
/** Wohnblock mit Flachdach und Balkonen. */
export function flats(seed: number): Kit {
  const k = new Kit(), r = P.rnd(seed * 17 + 3), w = 2.1, d = 1.15, n = 3 + Math.floor(r() * 2.4), h = n * 0.52, wall = [0xf4efe4, 0xe8d8bc, 0xdfe4e6, 0xf0cfa8][seed % 4], trim = [0xc8603c, 0x4f8a9a, 0x7a9a4a, 0xb08a3a][seed % 4];
  k.add('skin', new THREE.BoxGeometry(w, h + 0.4, d), wall, [0, h / 2 - 0.16, 0]); k.add('skin', new THREE.BoxGeometry(w + 0.08, 0.08, d + 0.08), 0x8d8a94, [0, h + 0.06, 0]); k.add('skin', new THREE.BoxGeometry(0.5, 0.22, 0.4), 0xb8b4bc, [0.4, h + 0.2, 0]);
  for (let f = 0; f < n; f++) { const y = 0.26 + f * 0.52; for (let i = 0; i < 5; i++) { const lit = r() < 0.4, x = -0.82 + i * 0.41; for (const s of [-1, 1]) k.add(lit ? 'glow' : 'skin', new THREE.BoxGeometry(0.24, 0.24, 0.03), lit ? 0xffcf80 : 0x3f5a78, [x, y + 0.04, s * d / 2], [0, 0, 0], 1, 1, lit ? 0.85 : 1); } for (const x of [-0.62, 0.62]) if (f) k.add('skin', new THREE.BoxGeometry(0.66, 0.2, 0.2), trim, [x, y - 0.14, d / 2 + 0.1]); for (const s of [-1, 1]) k.add('skin', new THREE.BoxGeometry(0.03, 0.24, 0.24), 0x3f5a78, [s * w / 2, y + 0.04, 0]); } return k;
}
/** Hochhaus: `red` für den runden roten Turm, sonst eine Scheibe aus Glas und Metall. */
export function highrise(red: boolean): Kit {
  const k = new Kit(), n = red ? 14 : 16, f = 0.44, w = red ? 1.7 : 2.5, d = red ? 1.7 : 1.05; k.add('skin', new THREE.BoxGeometry(w + 1.4, 0.7, d + 0.9), 0xd8d2cc, [0, 0.2, 0]);
  for (let i = 0; i < n; i++) { const y = 0.75 + i * f; if (red) { k.add('skin', new THREE.CylinderGeometry(0.92, 0.92, f * 0.56, 16), 0xb8432e, [0, y, 0]); k.add(i % 5 === 2 ? 'glow' : 'skin', new THREE.CylinderGeometry(0.87, 0.87, f * 0.5, 16), i % 5 === 2 ? 0xffd48a : 0x3a4c66, [0, y + f * 0.5, 0], [0, 0, 0], 1, 1, i % 5 === 2 ? 0.8 : 1); } else { k.add('skin', new THREE.BoxGeometry(w, f * 0.45, d), 0x9fb0c0, [0, y, 0]); k.add('skin', new THREE.BoxGeometry(w - 0.06, f * 0.6, d - 0.06), 0x2f4a6a, [0, y + f * 0.5, 0]); for (let q = 0; q < 4; q++) if ((i * 7 + q * 5) % 6 < 2) k.add('glow', new THREE.BoxGeometry(0.42, f * 0.42, d - 0.02), 0xffd890, [-0.9 + q * 0.6, y + f * 0.5, 0], [0, 0, 0], 1, 1, 0.8); } }
  const top = 0.75 + n * f; if (red) { k.add('skin', new THREE.CylinderGeometry(1.02, 0.98, 0.5, 16), 0xb8432e, [0, top + 0.1, 0]); k.add('metal', cyl(0.03, 0.05, 1.2, 6), 0xd8dce4, [0, top + 0.9, 0]); } else { for (let q = 0; q < 6; q++) k.add('metal', new THREE.BoxGeometry(0.05, top - 0.5, d + 0.06), 0xc4d0dc, [-1.25 + q * 0.5, top / 2 + 0.4, 0]); k.add('skin', new THREE.BoxGeometry(w * 0.6, 0.4, d * 0.7), 0x8494a4, [0, top + 0.05, 0]); } return k;
}
/** Bahnhof: langer Bau mit Uhr und Giebel in der Mitte. */
export function station(): Kit {
  const k = new Kit(), st = 0xf4e2bc, mid = new Kit(); k.add('skin', box(8.4, 1.15, 1.5), st, [0, 0.57, 0]); k.add('roof', new THREE.CylinderGeometry(0.62, 1.12, 8.5, 4, 1).rotateY(Math.PI / 4).rotateZ(Math.PI / 2).scale(1, 0.55, 1), 0x8a5a48, [0, 1.5, 0], [0, 0, 0], 1, 1.6); for (let i = 0; i < 13; i++) { const x = -3.9 + i * 0.65; if (Math.abs(x) > 1.2) { k.add('skin', new THREE.BoxGeometry(0.34, 0.66, 0.03), 0xffffff, [x, 0.52, 0.76]); k.add('glow', new THREE.BoxGeometry(0.25, 0.56, 0.04), 0xffd48a, [x, 0.52, 0.765], [0, 0, 0], 1, 1, 0.85); } }
  mid.add('skin', box(2.3, 1.75, 1.9), 0xfaeccc, [0, 0.87, 0]); mid.add('skin', gable(2.28, 0.8, 1.86), 0xfaeccc, [0, 1.75, 0]); saddle(mid, 2.3, 1.9, 1.75, 0.8, 0x8a5a48); put(k, mid, 0, 0, 0.1, 0); for (const x of [-0.68, 0, 0.68]) { k.add('glow', new THREE.BoxGeometry(0.42, 0.95, 0.04), 0xffd48a, [x, 0.55, 1.07], [0, 0, 0], 1, 1, 0.9); k.add('glow', new THREE.CylinderGeometry(0.21, 0.21, 0.04, 12).rotateX(Math.PI / 2), 0xffd48a, [x, 1.03, 1.07], [0, 0, 0], 1, 1, 0.9); }
  k.add('metal', new THREE.CylinderGeometry(0.33, 0.33, 0.06, 22).rotateX(Math.PI / 2), 0x30343c, [0, 1.95, 1.06]); k.add('glow', new THREE.CylinderGeometry(0.28, 0.28, 0.06, 22).rotateX(Math.PI / 2), 0xfffaf0, [0, 1.95, 1.08]); k.add('skin', new THREE.BoxGeometry(0.035, 0.22, 0.03), 0x1c2028, [0, 2.04, 1.12]); k.add('skin', new THREE.BoxGeometry(0.17, 0.035, 0.03), 0x1c2028, [0.07, 1.95, 1.12]); k.add('glow', new THREE.BoxGeometry(0.03, 0.2, 0.02), 0xe0301c, [-0.05, 1.87, 1.13], [0, 0, 0.6]); return k;
}
/** Zwei Gleise mit Schotter, Schwellen und Perrondach, entlang X. */
export function rails(len: number, stop: number): Kit {
  const k = new Kit(); k.add('rock', new THREE.BoxGeometry(len, 0.24, 2.5), 0xb0a294, [0, 0.02, 0], [0, 0, 0], 1, 14); for (const z of [-0.6, 0.6]) { for (const s of [-1, 1]) k.add('metal', new THREE.BoxGeometry(len, 0.07, 0.05), 0xc8d0dc, [0, 0.21, z + s * 0.24]); for (let i = 0; i < len / 0.55; i++) k.add('wood', new THREE.BoxGeometry(0.16, 0.05, 0.78), 0x7a5638, [-len / 2 + (i + 0.5) * 0.55, 0.15, z]); }
  k.add('skin', new THREE.BoxGeometry(9, 0.24, 0.42), 0xd8d2c8, [stop, 0.18, 0]); k.add('metal', new THREE.BoxGeometry(8.4, 0.06, 0.62), 0x6a8494, [stop, 1.12, 0]); for (let i = 0; i < 6; i++) k.add('metal', new THREE.BoxGeometry(0.06, 0.95, 0.06), 0x8a9aa8, [stop - 3.8 + i * 1.5, 0.65, 0]); return k;
}
/** Ein Zug: Lok und vier Wagen, fährt nach rechts. */
export function train(): Kit {
  const k = new Kit(); for (let i = 0; i < 5; i++) { const x = -i * 2.75, lok = i === 0, c = lok ? 0xd8342a : i % 2 ? 0xf2ede2 : 0xe8e2d6; k.add('skin', box(lok ? 2.4 : 2.6, 0.66, 0.6), c, [x, 0.68, 0]); k.add('skin', box(lok ? 2.0 : 2.5, 0.12, 0.5), 0x7c848e, [x, 1.05, 0]); k.add('skin', new THREE.BoxGeometry(2.42, 0.1, 0.62), lok ? 0xfaf6ee : 0xd8342a, [x, 0.44, 0]); if (lok) { k.add('skin', new THREE.BoxGeometry(0.05, 0.26, 0.46), 0x24364e, [x + 1.2, 0.82, 0]); for (const z of [-0.2, 0.2]) k.add('glow', ball(0.055, 6, 5), 0xfff4c8, [x + 1.22, 0.5, z]); } for (let q = 0; q < 5; q++) if (!lok || q > 2) k.add('glow', new THREE.BoxGeometry(0.32, 0.22, 0.63), 0xffdf9a, [x - 0.96 + q * 0.48, 0.8, 0], [0, 0, 0], 1, 1, 0.8); for (const q of [-0.8, 0.8]) k.add('skin', new THREE.BoxGeometry(0.6, 0.2, 0.5), 0x3a3a44, [x + q, 0.3, 0]); } return k;
}
/** Stadthaus: Tempelfront mit Säulen und breiter Treppe. */
export function temple(): Kit {
  const k = new Kit(), st = 0xfaf2de; for (let i = 0; i < 4; i++) k.add('skin', new THREE.BoxGeometry(3.4 - i * 0.16, 0.13, 3.1 - i * 0.2), 0xe6dcc8, [0, 0.06 + i * 0.13, 0.35 - i * 0.12]); k.add('skin', box(2.5, 1.5, 2.0), st, [0, 1.25, -0.35]); for (let i = 0; i < 6; i++) { const x = -1.15 + i * 0.46; k.add('skin', cyl(0.085, 0.1, 1.4, 10), 0xfffaea, [x, 1.22, 1.0]); k.add('skin', box(0.24, 0.1, 0.24), 0xfffaea, [x, 1.95, 1.0]); } k.add('skin', box(2.75, 0.26, 2.85), st, [0, 2.12, 0.05]);
  const top = new Kit(); top.add('skin', gable(2.7, 0.62, 2.75), st, [0, 2.24, 0]); saddle(top, 2.75, 2.8, 2.24, 0.62, 0x9a6a54, 0.08); put(k, top, 0, 0, 0.05, 0); for (const x of [-0.6, 0, 0.6]) k.add('glow', new THREE.BoxGeometry(0.28, 0.75, 0.04), 0xffd48a, [x, 1.05, 0.66], [0, 0, 0], 1, 1, 0.8); for (const s of [-1, 1]) { k.add('skin', box(1.2, 1.2, 1.4), st, [s * 1.85, 0.9, -0.5]); k.add('skin', box(1.3, 0.1, 1.5), 0xe6dcc8, [s * 1.85, 1.52, -0.5]); for (const y of [0.65, 1.15]) for (const x of [-0.28, 0.28]) k.add('skin', new THREE.BoxGeometry(0.2, 0.28, 0.03), 0x3f5a78, [s * 1.85 + x, y, 0.21]); } return k;
}
/** Fussballstadion mit Rasen, Tribünen und vier Lichtmasten. */
export function stadium(): Kit {
  const k = new Kit(); for (let i = 0; i < 6; i++) k.add('skin', new THREE.BoxGeometry(0.62, 0.05, 2.2), i % 2 ? 0x5fb84a : 0x4aa03c, [-1.55 + i * 0.62, 0.13, 0]); const w = (g: [number, number, number], x: number, z: number) => k.add('skin', new THREE.BoxGeometry(...g), 0xffffff, [x, 0.165, z]); for (const z of [-1, 1]) w([3.5, 0.02, 0.04], 0, z); for (const x of [-1.75, 0, 1.75]) w([0.04, 0.02, 2.0], x, 0); k.add('skin', new THREE.TorusGeometry(0.34, 0.02, 4, 22).rotateX(Math.PI / 2), 0xffffff, [0, 0.17, 0]); for (const s of [-1, 1]) for (const z of [-0.45, 0.45]) w([0.36, 0.02, 0.03], s * 1.57, z);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.add('skin', new THREE.BoxGeometry(4.0, 0.2 + i * 0.2, 0.22), [0xd8342a, 0xf4f0e8][i % 2], [0, 0.1 + i * 0.1, s * (1.3 + i * 0.22)]); k.add('skin', new THREE.BoxGeometry(4.2, 0.07, 1.2), 0xdfe4ea, [0, 1.75, -1.75], [0.12, 0, 0]); for (const x of [-1.9, 0, 1.9]) k.add('metal', new THREE.BoxGeometry(0.07, 1.7, 0.07), 0x8a9aa8, [x, 0.85, -2.2]); for (const x of [-2.3, 2.3]) for (const z of [-2.1, 2.1]) { k.add('metal', cyl(0.04, 0.06, 2.9, 6), 0xa8b4c0, [x, 1.45, z]); k.add('glow', new THREE.BoxGeometry(0.5, 0.26, 0.08), 0xfff8e0, [x, 2.95, z], [z < 0 ? 0.4 : -0.4, 0, 0], 1, 1, 1.1); } return k;
}
/** Spital: drei weisse Trakte und ein Landeplatz auf dem Dach. */
export function clinic(): Kit { const k = new Kit(); put(k, flats(4), -0.7, 0, -0.75, 0, 1.12); put(k, flats(8), 1.05, 0, 0.55, Math.PI / 2, 0.95); put(k, flats(0), -0.85, 0, 1.0, 0, 0.72); k.add('skin', new THREE.CylinderGeometry(0.5, 0.5, 0.05, 20), 0x4a5260, [-1.0, 2.42, -0.75]); k.add('skin', new THREE.TorusGeometry(0.4, 0.025, 4, 24).rotateX(Math.PI / 2), 0xfff4d0, [-1.0, 2.46, -0.75]); for (const x of [-0.12, 0.12]) k.add('skin', new THREE.BoxGeometry(0.06, 0.02, 0.36), 0xfff4d0, [-1.0 + x, 2.46, -0.75]); k.add('skin', new THREE.BoxGeometry(0.24, 0.02, 0.06), 0xfff4d0, [-1.0, 2.46, -0.75]); return k; }
/** Technikmuseum: grosse Halle mit farbigen Rohren, Kugel und Windrad davor. */
export function hall(): Kit {
  const k = new Kit(); k.add('skin', new THREE.BoxGeometry(4.2, 1.5, 2.2), 0xe4e8ec, [0, 0.6, -0.3]); k.add('skin', new THREE.BoxGeometry(4.3, 0.12, 2.3), 0x4a5a70, [0, 1.38, -0.3]); for (let i = 0; i < 6; i++) { k.add('glow', new THREE.BoxGeometry(0.5, 0.7, 0.04), i % 2 ? 0xffd890 : 0xa8e0ff, [-1.75 + i * 0.7, 0.62, 0.81], [0, 0, 0], 1, 1, 0.8); k.add('skin', new THREE.CylinderGeometry(0.13, 0.13, 0.7, 10), [0xe8403a, 0xf2b01e, 0x2f8fd8, 0x4fb84a, 0xe8403a, 0xf2b01e][i], [-1.75 + i * 0.7, 1.75, -0.5 + (i % 2) * 0.5]); }
  k.add('metal', ball(0.42, 16, 12), 0xc8d4e0, [1.3, 0.62, 1.55]); k.add('metal', cyl(0.05, 0.08, 0.3, 8), 0x8a94a0, [1.3, 0.12, 1.55]); k.add('metal', cyl(0.03, 0.045, 1.5, 7), 0xd8dce4, [-1.5, 0.75, 1.5]); for (let i = 0; i < 3; i++) k.add('skin', new THREE.BoxGeometry(0.08, 0.62, 0.03), [0xe8403a, 0xf2b01e, 0x2f8fd8][i], [-1.5 + Math.sin(i * 2.094) * 0.32, 1.5 + Math.cos(i * 2.094) * 0.32, 1.56], [0, 0, -i * 2.094]); return k;
}
/** Wohnturm auf der Kuppe. */
export function keep(): Kit { const k = new Kit(), st = 0xece0c8, t = new Kit(); t.add('skin', box(1.7, 2.3, 1.5), st, [0, 1.15, 0]); t.add('skin', gable(1.68, 0.95, 1.46), st, [0, 2.3, 0]); saddle(t, 1.7, 1.5, 2.3, 0.96, 0x9a4a34, 0.14); for (const y of [0.8, 1.45, 2.0]) for (const x of [-0.45, 0.45]) pane(t, [x, y, 0.76], 0, (x + y) % 1 > 0.4, 0, 1); put(k, t, 0, 0, 0, 0.25); put(k, house(33, { w: 0.9, d: 0.9, timber: true }), 1.3, 0, 0.55, -0.2, 0.9); return k; }
/** Burg mit Bergfried, Ringmauer und Wehrgang. */
export function fortress(): Kit {
  const k = new Kit(), st = 0xf0e2c6, t = new Kit(), pal = new Kit(); t.add('skin', box(0.95, 2.7, 0.95), st, [0, 1.35, 0]); t.add('wood', box(1.12, 0.42, 1.12), 0xa06a40, [0, 2.6, 0], [0, 0, 0], 1, 0.8); t.add('skin', gable(0.93, 0.8, 0.9), st, [0, 2.8, 0]); saddle(t, 1.02, 1.05, 2.8, 0.82, 0xa04c34, 0.1); put(k, t, -0.6, 0, -0.5, 0.1); pal.add('skin', box(1.1, 1.4, 1.9), st, [0, 0.7, 0]); pal.add('skin', gable(1.08, 0.85, 1.86), st, [0, 1.4, 0]); saddle(pal, 1.1, 1.9, 1.4, 0.86, 0xa04c34); for (const y of [0.55, 1.1]) for (const z of [-0.55, 0, 0.55]) pane(pal, [0.555, y, z], Math.PI / 2, z === 0, 0xa83a2c, 1); for (const x of [-0.28, 0.28]) pane(pal, [x, 1.0, 0.96], 0, true, 0xa83a2c, 1); put(k, pal, 0.75, 0, -0.35, 0.2);
  put(k, rampart(1.95, 0, Math.PI * 2), 0, 0, 0); for (const a of [0.5, 2.6, 4.0, 5.6]) { const x = Math.cos(a) * 1.95, z = Math.sin(a) * 1.95; k.add('skin', cyl(0.27, 0.3, 1.1, 9), st, [x, 0.5, z]); k.add('roof', cone(0.4, 0.62, 9), 0xa04c34, [x, 1.36, z], [0, 0, 0], 1, 1.4); } return k;
}
/** Die Häuserformen, aus denen die Quartiere bestehen. Die ersten zehn sind klein, der Rest gross. */
export const STOCK = () => [...Array.from({ length: 10 }, (_, i) => house(i * 13 + 5, { lite: true, wall: WALLS[i % WALLS.length], timber: i % 4 === 1 })), ...[0, 1, 2, 3].map(flats)];
