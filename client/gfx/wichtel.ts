// Entwurf für den neuen Wichtel: ein frecher Waldwicht mit Knollennase, Zahnlücke, riesigen Ohren und einer zerknautschten Filzmütze.
// Drei Fassungen: Lausbub (Welle 2), Plünderer (Welle 6), Wüterich (Welle 12).
// Er hat dieselben Gelenke wie der bisherige Wichtel in `creeps.ts`, darum läuft er mit demselben Gang. Im Spiel steht er noch nicht.
// Bis zu 110 laufen zusammen, darum ist er sparsamer gebaut als die anderen.
import * as THREE from 'three';
import { Build, G } from './creeps.ts';
import type { Draw } from './creeps.ts';
import { fine, more } from './models.ts';
import type { Mat } from './models.ts';
import { flesh, mirror, tube } from './flesh.ts';
import type { Blob, Flesh, Shape3, Stain, V3 } from './flesh.ts';
import { globe, lids } from './eyes.ts';
import type { Eye } from './eyes.ts';
import { O, seg as segs, tone, blend, set, models } from './brut.ts';
import type { Add, Entwurf, Tier } from './brut.ts';

interface Look { skin: number; dark: number; pale: number; nose: number; coat: number; hat: number; brow: number; eye: Partial<Eye> }
const LOOK: Record<Tier, Look> = {
  1: { skin: 0x78b83e, dark: 0x3f7228, pale: 0xb6d678, nose: 0xc8885a, coat: 0x8a55b8, hat: 0xd8301e, brow: 0x3a5a1e, eye: { iris: 0xd88a14, white: 0xf0e8cc, wide: 0.6, pupil: 0.5, up: 0.7, low: 0.42, mood: 0.1 } },
  2: { skin: 0x62a034, dark: 0x315c22, pale: 0xa2c268, nose: 0xc07448, coat: 0x6f429c, hat: 0xc8281a, brow: 0x2c4418, eye: { iris: 0xe89a10, white: 0xe8dcb4, wide: 0.57, pupil: 0.42, up: 0.6, low: 0.36, mood: 0.32 } },
  3: { skin: 0x4a842c, dark: 0x22441a, pale: 0x86a850, nose: 0xa85636, coat: 0x4e2c78, hat: 0xb81e16, brow: 0x1c2c12, eye: { iris: 0xf0780c, white: 0xe0c888, wide: 0.55, pupil: 0.32, glow: 1, up: 0.54, low: 0.34, mood: 0.62 } },
};
const BARK = [0x3e2a1a, 0x6e4c2e, 0x94703e], THORN = [0x3a2418, 0x7a4a2c, 0xd8b888], ROPE = [0x8a6c3c, 0xb8965a, 0x8a6c3c], WOOD = [0x5a3a20, 0x8a5e34, 0x7a5230], TOOTH = [0xb89a64, 0xf0e2b8, 0xf6eccc];
/** Sparsamer als bei den anderen Gegnern: weniger Ringe je Schlauch und je Körper. */
const seg = (a: number, b: number) => segs(a * [0.7, 0.73, 0.8, 0.8][fine.q], b * [0.7, 0.73, 0.8, 0.8][fine.q]), steps = (n: number) => Math.max(2, Math.round(n * [0.62, 1, 1.65, 2.8][fine.q]));
/** Schlauch, der am Ende rund zuläuft, statt offen zu stehen: Zehen, Finger, Zähne. */
function pipe(pts: V3[], rad: number[], n0: number, c: number[], flat: number, shut: boolean): THREE.BufferGeometry {
  const n = more(n0, 0.55), g = tube(pts, rad, n, c, [1], flat, steps(pts.length)), r = rad[rad.length - 1], e = pts[pts.length - 1], a = pts[0]; if (!shut || r < Math.max(...rad) * 0.3 || Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]) < 1e-3) return g;
  const A = (k: string) => [...(g.attributes[k].array as Float32Array)], P = A('position'), N = A('normal'), T = A('tint'), U = A('uv'), I = [...g.index!.array], m = P.length / 3, b = pts[pts.length - 2], l = Math.hypot(e[0] - b[0], e[1] - b[1], e[2] - b[2]) || 1, d = [0, 1, 2].map(i => (e[i] - b[i]) / l), rows = fine.q > 1 ? [[0.72, 0.42], [0, 0.62]] : [[0, 0.5]];
  rows.forEach(([w, h], j) => { for (let i = 0; i <= n; i++) { const o = m - n - 1 + i; for (let q = 0; q < 3; q++) { P.push(e[q] + (P[o * 3 + q] - e[q]) * w + d[q] * r * h); N.push(N[o * 3 + q] * w + d[q] * (1 - w * 0.4)); T.push(T[o * 3 + q]); } U.push(U[o * 2], U[o * 2 + 1]); } for (let i = 0; i < n; i++) { const x = m - n - 1 + j * (n + 1) + i, y = x + n + 1; I.push(x, x + 1, y); if (w) I.push(x + 1, y + 1, y); } });
  const q = new THREE.BufferGeometry(); for (const [k, v, z] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['tint', T, 3]] as const) q.setAttribute(k, new THREE.Float32BufferAttribute(v, z)); q.setIndex(I); q.normalizeNormals(); return q;
}
const hose = (add: Add, m: Mat, pts: V3[], rad: number[], c: number[], n = 9, flat = 1, lit = 1.12) => set(add, m, pipe(pts, rad, n, c, flat, m !== 'cloth'), O, O, 1, lit);
const later = <T>(l: T[]) => (fine.q ? l : []);

/** Kopf in Kopfradien um seine Mitte. */
const HEAD: V3 = [0.06, 0.5, 0], R = 0.2, EYE: V3 = [0.5, 0.29, 0.43], EYES = 0.3;
function skull(t: Tier, o: Look): Shape3 {
  const jaw = [0.94, 1, 1.1][t - 1], open = [0.16, 0.165, 0.185][t - 1], brow = [0.7, 1, 1.45][t - 1], red = blend(o.skin, 0xc8583a, 0.5);
  const B: Blob[] = [
    { at: [-0.1, 0.22, 0], r: [0.86, 0.78, 0.9], one: true }, { at: [0.08, -0.36, 0], r: [0.78, 0.6, 0.88 * jaw], k: 0.3, one: true }, { at: [0.54, -0.9, 0], r: [0.3, 0.19 * jaw, 0.3 * jaw], k: 0.22, one: true },
    { at: [0.54, -0.1, 0.6], r: [0.28, 0.2, 0.26], k: 0.14 }, { at: [0.6, 0.64, 0.4], r: [0.22 * brow, 0.09 * brow, 0.26], k: 0.12, rx: 0.12 + t * 0.09 },
    { at: [0.76, 0.29, 0.52], r: [0.26, 0.26, 0.27], k: 0.1, cut: true },
    // Maul: ein breites Grinsen, das zu den Ohren hochzieht
    { at: [0.92, -0.62, 0], r: [0.36, open, 0.42], k: 0.05, cut: true, one: true }, { at: [0.78, -0.51, 0.42], r: [0.34, open * 0.8, 0.26], k: 0.06, cut: true, rx: -0.5 }, { at: [0.68, -0.36, 0.64], r: [0.26, open * 0.5, 0.17], k: 0.08, cut: true, rx: -0.8 },
    // Knollennase mit Flügeln
    { at: [0.8, 0.12, 0], r: [0.22, 0.22, 0.13], k: 0.14, one: true }, { at: [1.03, -0.1, 0], r: [0.34, 0.265, 0.3], k: 0.1, one: true, rz: -0.12 }, { at: [0.9, -0.17, 0.23], r: [0.18, 0.15, 0.13], k: 0.08 }, { at: [1.02, -0.36, 0.11], r: [0.08, 0.06, 0.055], k: 0.04, cut: true },
  ];
  const P: Stain[] = [
    { at: [0.55, -0.85, 0], r: 0.45, c: o.pale, a: 0.85, one: true }, { at: [1.25, -0.08, 0], r: 0.4, c: o.nose, a: 0.95, one: true }, { at: [0.72, -0.15, 0.62], r: 0.28, c: red, a: 0.75 }, { at: [0.7, 0.33, 0.45], r: 0.36, c: o.dark, a: 0.55 },
    { at: [0.62, -0.62, 0], r: 0.32, c: 0x34080f, a: 1, one: true }, { at: [0.6, -0.6, 0.24], r: 0.27, c: 0x34080f, a: 1 }, { at: [0.52, -0.46, 0.5], r: 0.2, c: 0x34080f, a: 1 }, { at: [0.68, -0.76, 0], r: 0.13, c: 0xb04a4a, a: 0.9, one: true }, { at: [-0.7, 0, 0], r: 0.6, c: o.dark, a: 0.7, one: true },
  ];
  return { from: [0.1, -0.46, 0], far: 2.1, seg: seg(54, 58), skin: o.skin, rough: 0.006, blobs: B, paint: P };
}
/** Ohr wie ein breites Blatt, gebaut um seine Mitte, Spitze nach oben, offen nach vorn. */
const earShape = (o: Look): Shape3 => ({ from: [0, -0.1, 0], far: 1.7, seg: seg(22, 30), skin: o.skin, rough: 0.006, blobs: [{ at: [0, -0.2, 0], r: [0.15, 0.58, 0.44], one: true }, { at: [-0.03, 0.42, 0.04], r: [0.1, 0.66, 0.26], k: 0.22, one: true }, { at: [-0.1, 1.0, 0.08], r: [0.06, 0.38, 0.1], k: 0.15, one: true }, { at: [0.18, -0.08, 0], r: [0.17, 0.52, 0.31], k: 0.07, cut: true, one: true }, { at: [0.13, 0.45, 0.04], r: [0.13, 0.46, 0.15], k: 0.07, cut: true, one: true }], paint: [{ at: [0.06, -0.05, 0], r: 0.42, c: blend(o.pale, 0xd87858, 0.65), a: 0.9, one: true }, { at: [0.02, 0.5, 0.04], r: 0.3, c: blend(o.pale, 0xd87858, 0.5), a: 0.8, one: true }, { at: [-0.08, 1.25, 0.08], r: 0.32, c: o.dark, a: 0.85, one: true }] });

/** Aufgenähter Flicken: ein Stück Stoff, das genau der Form darunter folgt. `u` und `v` spannen ihn auf. */
function patch(f: Flesh, c: V3, u: V3, v: V3, col: number, thick = 0.035): { geo: THREE.BufferGeometry; edge: (a: number, b: number) => { p: V3; n: V3 } } {
  const n = [3, 4, 6, 8][fine.q], P: number[] = [], N: number[] = [], T: number[] = [], U: number[] = [], I: number[] = [], q = new THREE.Color(col), at = (a: number, b: number) => f.hit([0, 1, 2].map(i => c[i] + u[i] * a * (1 - b * b * 0.1) + v[i] * b * (1 - a * a * 0.12)) as V3);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * 2 - 1, b = (j / n) * 2 - 1, { p, n: w } = at(a, b), rim = i % n === 0 || j % n === 0, h = rim ? -0.02 : thick, k = (rim ? 0.6 : 1) * (1 + 0.1 * Math.sin(a * 9) * Math.sin(b * 9)); P.push(p[0] + w[0] * h, p[1] + w[1] * h, p[2] + w[2] * h); N.push(...w); T.push(q.r * k, q.g * k, q.b * k); U.push(0, 0); }
  // Die Drehrichtung hängt davon ab, wie `u` und `v` zur Haut stehen
  const e = at(0, 0).n, x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], out = x * e[0] + y * e[1] + z * e[2] > 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; if (out) I.push(a, a + 1, b, a + 1, b + 1, b); else I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('tint', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I); return { geo: g, edge: at };
}
/** Teile in eigenen Einheiten zeichnen: `at` ist die Mitte, `k` die Grösse. */
const local = (add: Add, at: V3, k: number) => { const on = (m: Mat, g: THREE.BufferGeometry, lit = 1.12) => set(add, m, g, at, O, k, lit); return { on, line: (m: Mat, pts: V3[], rad: number[], c: number[], n = 7, flat = 1, lit = 1.12) => on(m, pipe(pts, rad, n, c, flat, m !== 'cloth'), lit) }; };
type Local = ReturnType<typeof local>;
const out = (h: { p: V3; n: V3 }, d: number): V3 => [h.p[0] + h.n[0] * d, h.p[1] + h.n[1] * d, h.p[2] + h.n[2] * d];
/** Grobe Stiche rund um einen Flicken. */
function sew(q: Local, e: (a: number, b: number) => { p: V3; n: V3 }, c: number) { for (const [a, b, x, y] of later([[-0.5, 1, 0, 1], [0.5, 1, 0, 1], [-0.5, -1, 0, 1], [0.5, -1, 0, 1], [1, -0.5, 1, 0], [1, 0.5, 1, 0], [-1, -0.5, 1, 0], [-1, 0.5, 1, 0]])) q.line('skin1', [out(e(a - x * 0.2, b - y * 0.2), 0.02), out(e(a, b), 0.045), out(e(a + x * 0.2, b + y * 0.2), 0.02)], [0.012, 0.018, 0.012], [c], 4); }
/** Waldpilz mit braunem Hut. `up` ist die Richtung, in die er wächst. */
function shroom(q: Local, p: V3, up: V3, r: number, c: number) { const P = (u: number): V3 => [p[0] + up[0] * u * r, p[1] + up[1] * u * r, p[2] + up[2] * u * r]; q.line('skin1', [P(-0.4), P(0.8), P(1.5)], [0.3 * r, 0.26 * r, 0.22 * r], [0xd8c49a, 0xe8d8b0], 6); q.line('skin1', [P(1.3), P(1.36), P(1.6), P(1.85), P(2.05), P(2.14)], [0.2 * r, 0.95 * r, 1.0 * r, 0.78 * r, 0.4 * r, 0.02 * r], [0xe0c890, tone(c, 0.8), c, tone(c, 1.25)], 10); }

/** Bein mit knubbligem Knie. Gelenke und Längen sind dieselben wie bei `Build.leg`. */
function leg(b: Build, name: string, s: number, phase: number, o: Look, t: Tier) {
  const x = 0, y = 0.2, z = 0.095 * s, r = 0.066, l = (y - r * 0.6) * 0.545, w = [0.94, 1.05, 1.18][t - 1], up = b.part(name, [x, y, z], ''), low = b.part(name + 'k', [x, y - l, z], name), f = b.part(name + 'f', [x, y - 2 * l, z], name + 'k'), Y = y - 2 * l; b.legs.push({ name, x, y, z, r, phase, bend: 1 });
  hose(up, 'skin1', [[x, y + 0.035, z], [x, y - l * 0.4, z], [x + 0.004, y - l * 1.1, z]], [0.05 * w, 0.052 * w, 0.038 * w], [o.skin], 9);
  hose(low, 'skin1', [[x + 0.002, y - l * 0.8, z], [x + 0.008, y - l * 1.02, z], [x - 0.002, y - l * 1.45, z], [x, y - l * 2.08, z]], [0.036 * w, 0.043 * w, 0.036 * w, 0.031 * w], [o.skin, blend(o.skin, o.dark, 0.4)], 9);
  if (t === 2) for (let i = 0; i < 2; i++) hose(low, 'cloth', [[x, y - l * (1.35 + i * 0.3), z], [x, y - l * (1.7 + i * 0.3), z]], [0.045 - i * 0.003, 0.042], [0xa88e64, 0x7c6440], 8); if (t === 3) { set(low, 'skin1', flesh({ seg: seg(14, 16), skin: BARK[1], rough: 0.05, bark: true, blobs: [{ at: [0, 0, 0], r: [0.62, 1, 0.66], one: true }, { at: [-0.7, 0, 0], r: [0.5, 1.4, 0.9], k: 0.05, cut: true, one: true }], paint: [{ at: [0.3, 0.95, 0], r: 0.5, c: BARK[2], a: 0.9, one: true }] }).geo, [x + 0.018, y - l * 1.42, z], O, 0.072); }
  // Fuss: zu gross für ihn, mit dicker grosser Zehe innen
  set(f, 'skin1', flesh({ seg: seg(14, 20), skin: blend(o.skin, o.dark, 0.25), rough: 0.008, blobs: [{ at: [0, 0, 0], r: [0.6, 0.42, 0.46], one: true }, { at: [0.6, -0.14, 0], r: [0.62, 0.28, 0.58], k: 0.3, one: true }, { at: [-0.42, -0.1, 0], r: [0.32, 0.32, 0.36], k: 0.2, one: true }], paint: [{ at: [0.4, -0.5, 0], r: 0.6, c: 0x5a3e22, a: 0.9, one: true }, { at: [-0.5, -0.4, 0], r: 0.4, c: 0x5a3e22, a: 0.9, one: true }] }).geo, [x + 0.018, Y - 0.006, z], O, 0.076 * w);
  for (const [i, q] of [-1, -0.2, 0.5, 1.1].entries()) { const d = q * 0.034 * s * w, k = [0.022, 0.0165, 0.015, 0.0135][i] * w, L = [0.112, 0.112, 0.104, 0.092][i]; hose(f, 'skin1', [[x + 0.055, Y - 0.014, z + d * 0.85], [x + L, Y - 0.014, z + d * 1.1], [x + L + 0.012, Y - 0.02, z + d * 1.13]], [k, k * 1.12, k * 0.5], [blend(o.skin, o.dark, 0.3), blend(o.skin, 0xc8785a, 0.3)], 7); }
}
/** Arm im weiten Ärmel, mit Hand. `grip` schliesst sie um einen Stiel. */
function arm(add: Add, s: number, o: Look, t: Tier, hand: V3, grip: boolean) {
  const w = [0.94, 1.04, 1.2][t - 1], [hx, hy, hz] = hand, el: V3 = [hx * 0.25, 0.3, hz + 0.008 * s];
  hose(add, 'skin1', [[0, 0.385, 0.11 * s], [0.0, 0.375, 0.16 * s], [el[0] * 0.7, 0.34, hz - 0.012 * s], el, [hx * 0.5, 0.27, hz + 0.006 * s]], [0.035, 0.056 * w, 0.05 * w, 0.05 * w, 0.054 * w], [o.coat, o.coat, tone(o.coat, 0.85)], 10);
  hose(add, 'cloth', [[hx * 0.44, 0.275, hz + 0.007 * s], [hx * 0.62, 0.257, hz + 0.005 * s]], [0.063 * w, 0.054 * w], [tone(o.coat, 1.35), tone(o.coat, 1.1)], 10);
  hose(add, 'skin1', [[hx * 0.35, 0.285, hz], [hx * 0.75, 0.24, hz], [hx, hy, hz]], [0.034 * w, 0.032 * w, 0.03 * w], [o.skin], 8);
  set(add, 'skin1', flesh({ seg: seg(12, 16), skin: o.skin, rough: 0.008, blobs: [{ at: [0, 0, 0], r: [0.55, 0.5, 0.42], one: true }, { at: [0.3, -0.22, 0], r: [0.4, 0.36, 0.44], k: 0.25, one: true }] }).geo, [hx + 0.008, hy, hz], O, 0.066 * w);
  for (let i = 0; i < 4; i++) { const thumb = i === 3, q = (i - 1) * 0.028; const a: V3[] = thumb ? [[hx, hy + 0.008, hz - 0.024 * s], [hx + 0.036, hy + 0.014, hz - 0.042 * s], [hx + 0.054, hy - 0.004, hz - 0.03 * s]] : grip ? [[hx + 0.014, hy + q, hz + 0.022 * s], [hx + 0.055, hy + q, hz + 0.03 * s], [hx + 0.06, hy + q - 0.003, hz - 0.01 * s]] : [[hx + 0.016, hy - 0.014, hz + q], [hx + 0.045, hy - 0.044, hz + q * 1.3], [hx + 0.042, hy - 0.08, hz + q * 1.4]];
    hose(add, 'skin1', a, [0.018 * w, 0.0175 * w, 0.009 * w], [o.skin, blend(o.skin, t === 3 ? 0x2a1c14 : 0xc8785a, 0.35)], 6); }
}
/** Was er in der rechten Hand trägt: Steinschleuder, Kochlöffel, Dornenkeule. */
function gear(add: Add, t: Tier, at: V3, o: Look) {
  const P = (u: number, x = 0, z = 0): V3 => [at[0] + 0.034 + u * 0.88 + x * 0.1, at[1] + u * 0.1 - x * 0.88, at[2] + z * 0.9 + u * 0.46];
  if (t === 1) { hose(add, 'skin1', [P(-0.06), P(0.02), P(0.1)], [0.013, 0.015, 0.016], WOOD, 7); for (const s of [1, -1]) { hose(add, 'skin1', [P(0.085), P(0.13, 0, 0.035 * s), P(0.2, 0, 0.05 * s)], [0.014, 0.013, 0.01], WOOD, 6); if (fine.q) hose(add, 'skin1', [P(0.185, 0, 0.05 * s), P(0.16, 0.05, 0.03 * s), P(0.15, 0.08, 0)], [0.007], [0x3a2018], 5); } }
  if (t === 2) { hose(add, 'skin1', [P(-0.09), P(0.03, 0.004), P(0.16, -0.004), P(0.27)], [0.016, 0.013, 0.014, 0.02], WOOD, 8); set(add, 'skin1', flesh({ seg: seg(18, 20), skin: 0x9a6c3e, rough: 0.01, blobs: [{ at: [0, 0, 0], r: [1.15, 0.5, 0.85], one: true }, { at: [0.05, 0.42, 0], r: [0.88, 0.5, 0.62], k: 0.06, cut: true, one: true }], paint: [{ at: [0, -0.1, 0], r: 0.6, c: 0x5a3418, a: 0.8, one: true }] }).geo, P(0.32), [0, -0.48, 0.1], 0.078); }
  if (t === 3) { hose(add, 'skin1', [P(-0.1), P(0.02, 0.006), P(0.14, -0.01), P(0.21, 0.008), P(0.28), P(0.33)], [0.018, 0.02, 0.026, 0.05, 0.056, 0.02], BARK, 9); for (let i = 0; i < (fine.q ? 9 : 6); i++) { const a = i * 2.4, u = 0.17 + (i % 3) * 0.05, x = Math.cos(a), z = Math.sin(a); hose(add, 'skin', [P(u, x * 0.03, z * 0.03), P(u + 0.012, x * 0.075, z * 0.075), P(u + 0.03, x * 0.115, z * 0.115)], [0.017, 0.011, 0.002], THORN, 5); } hose(add, 'skin1', [P(0.09, -0.004), P(0.13, -0.008)], [0.033], [o.coat], 8); }
}

function draw(t: Tier): Draw {
  const b = new Build(), o = LOOK[t], bulk = [0.92, 1.02, 1.14][t - 1], B = b.part('body', [0, 0.2, 0], ''), H = b.part('head', [0.02, 0.38, 0]), C = b.part('hat', [-0.02, 0.62, 0], 'head'), C2 = b.part('hat2', [-0.09, 0.82, 0], 'hat');
  leg(b, 'legR', 1, 0, o, t); leg(b, 'legL', -1, Math.PI, o, t);
  // Kittel: runder Bauch, unten weit und ausgefranst
  const U = 0.2, trunk = local(B, [0, 0.3, 0], U), g0 = (g: number): Blob[] => [{ at: [0.05, -0.05, 0], r: [0.72 * bulk + g, 0.62 + g, 0.78 * bulk + g], one: true }, { at: [-0.03, 0.42, 0], r: [0.52 * bulk + g, 0.42 + g, 0.68 * bulk + g], k: 0.25, one: true }, { at: [0, -0.52, 0], r: [0.82 * bulk + g, 0.3 + g, 0.92 * bulk + g], k: 0.22, one: true }];
  const coat = flesh({ from: [0, -0.05, 0], far: 1.5, seg: seg(28, 40), skin: o.coat, rough: 0.012, blobs: [...g0(0), { at: [0, -0.98, 0], r: [2, 0.4, 2], k: 0.05, cut: true, one: true }, ...[0.35, 1.0, 1.7, 2.5].map((a): Blob => ({ at: [Math.cos(a) * 0.92, -0.5, Math.sin(a) * 1.02], r: [0.14, 0.34, 0.14], k: 0.14, cut: true }))], paint: [{ at: [0.5, 0.35, 0], r: 0.4, c: tone(o.coat, 1.5), a: 0.5, one: true }, { at: [0, -0.75, 0], r: 0.9, c: tone(o.coat, 0.5), a: 0.6, one: true }] }); trunk.on('skin1', coat.geo);
  for (let i = 0, n = fine.q ? 12 : 8; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.2, x = Math.cos(a), z = Math.sin(a), l = 0.2 + ((i * 5) % 4) * 0.035; trunk.line('cloth', [[x * 0.7 * bulk, -0.5, z * 0.8 * bulk], [x * 0.78 * bulk, -0.62, z * 0.88 * bulk], [x * 0.82 * bulk, -0.62 - l, z * 0.92 * bulk]], [0.2, 0.17, 0.03], [o.coat, tone(o.coat, 0.7)], 6, 0.35); }
  const ring = (y: number, d: number, n: number) => Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / n) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), h = coat.near([x * 0.74 * bulk + 0.04, y, z * 0.8 * bulk]); return [h.p[0] + h.n[0] * d, y - x * 0.04, h.p[2] + h.n[2] * d]; });
  trunk.line('skin1', ring(-0.28, 0.05, 12), [0.075], t === 1 ? ROPE : [0x4a2e1c, 0x5e3e26, 0x4a2e1c], 7); const k0 = ring(-0.28, 0.1, 12)[0];
  if (t === 1) { trunk.line('skin1', [[k0[0], -0.32, -0.08], [k0[0] + 0.07, -0.3, 0], [k0[0], -0.34, 0.08]], [0.06, 0.09, 0.06], ROPE, 7); for (const s of [1, -1]) trunk.line('skin1', [[k0[0] + 0.03, -0.32, 0.03 * s], [k0[0] + 0.1, -0.45, 0.1 * s], [k0[0] + 0.08, -0.66, 0.13 * s]], [0.05, 0.045, 0.055], ROPE, 6); }
  else B('metal', new THREE.TorusGeometry(0.03, 0.008, more(6), more(16)), t === 2 ? 0xd8a040 : 0x8a8478, [k0[0] * U + 0.004, 0.238, 0], [0, Math.PI / 2, 0], 1, 1, 1.2);
  if (t < 3) { const p = patch(coat, [0.6, 0.0, 0.62], [-0.16, 0, 0.17], [0, 0.17, 0], t === 1 ? 0xb8863a : 0x5a7a3a); trunk.on('skin1', p.geo); sew(trunk, p.edge, 0x3a2014); }

  // Kopf
  const f: Flesh = flesh(skull(t, o)), head = local(H, HEAD, R); head.on('skin1', f.geo);
  const E: Eye = { iris: 0, white: 0, lid: tone(o.skin, 0.92), rim: 0x5a2a1c, lash: 0x18200a, turn: 0.38, tilt: 0.12, span: 0.98, fat: 1.05, ...o.eye }, look = (s: number): Eye => ({ ...E, look: [0, -0.16 * s] });
  for (const s of [1, -1]) {
    const p: V3 = [EYE[0], EYE[1], EYE[2] * s], at: V3 = [HEAD[0] + p[0] * R, HEAD[1] + p[1] * R, p[2] * R]; set(H, 'eye', globe(EYES, look(s), s), at, O, R); set(H, 'skin1', lids(EYES, E, s, q => { const n = f.near([q[0] + p[0], q[1] + p[1], q[2] + p[2]]); return { ...n, p: [n.p[0] - p[0], n.p[1] - p[1], n.p[2] - p[2]] }; }), at, O, R);
    // Buschige Brauen aus Strähnen, innen tiefer, je böser desto dichter
    const n = fine.q ? 5 + t : 3, dip = [0.0, 0.07, 0.15][t - 1]; for (let i = 0; i < n; i++) { const u = i / (n - 1), q = f.near(f.near([0.74 + t * 0.05 - u * 0.24, 0.66 - dip * (1 - u) + 0.05 * Math.sin(u * 3), (0.2 + u * 0.5) * s]).p), l = 0.2 + t * 0.03; head.line('skin1', [out(q, -0.03), [q.p[0] + q.n[0] * 0.11, q.p[1] + 0.03, q.p[2] + 0.08 * s], [q.p[0] + q.n[0] * 0.09 - u * 0.05, q.p[1] + 0.03 + l * (0.1 + 0.12 * u), q.p[2] + l * 0.95 * s]], [0.06 + t * 0.008, 0.055 + t * 0.008, 0.004], [o.brow, tone(o.brow, 1.6)], 6); }
    // Zähne paarweise. In der Mitte klafft die Lücke, unten stehen beim Wüterich zwei Hauer
    head.line('skin', [[0.7, -0.4, 0.165 * s], [0.775, -0.47, 0.17 * s], [0.785, -0.55, 0.17 * s], [0.78, -0.63, 0.17 * s]], [0.08, 0.088, 0.09, 0.078], TOOTH, 8); if (fine.q || t > 1) head.line('skin', [[0.66, -0.35, 0.36 * s], [0.73, -0.42, 0.37 * s], [0.73, -0.53, 0.365 * s]], [0.055, 0.055, t > 1 ? 0.004 : 0.02], TOOTH, 6);
    if (t > 1) head.line('skin', [[0.62, -0.8, 0.38 * s], [0.72, -0.64, 0.42 * s], [0.75, -0.62 + t * 0.075, 0.45 * s]], [0.06, 0.05, 0.004], TOOTH, 7);
    const N = b.part(s > 0 ? 'earR' : 'earL', [0.03, 0.52, s * 0.18], 'head'), g = flesh(earShape(o)).geo; set(N, 'skin1', s > 0 ? g : mirror(g), [0.03, 0.545, s * 0.27], [s * [1.18, 1.28, 1.12][t - 1], s * 0.3, 0.12], [0.165, 0.18, 0.172][t - 1]);
    if (t === 2 && s < 0) N('metal', new THREE.TorusGeometry(0.026, 0.006, more(5), more(14)), 0xe0b04a, [0.02, 0.535, -0.41], [0, 0.4, 0], 1, 1, 1.25);
  }

  // Mütze: zerknautschter Filz. Die Spitze ist ein eigenes Gelenk, ihr runder Ansatz sitzt genau im Drehpunkt, darum reisst nichts auf.
  const cap = local(C, [0.02, 0.62, 0], 0.2), felt = flesh({ from: [-0.12, 0.35, 0], far: 1.9, seg: seg(28, 38), skin: o.hat, rough: 0.014, blobs: [{ at: [0, 0.12, 0], r: [0.98, 0.56, 1.0], one: true }, { at: [-0.2, 0.62, 0], r: [0.64, 0.44, 0.67], k: 0.2, one: true }, { at: [-0.5, 0.95, 0], r: [0.44, 0.3, 0.44], k: 0.16, one: true }, { at: [0.72, 0.62, 0.35], r: [0.42, 0.09, 0.7], k: 0.16, cut: true, one: true, rz: -0.35, rx: 0.3 }, { at: [-0.1, 0.42, -1.12], r: [0.6, 0.09, 0.4], k: 0.16, cut: true, one: true, rx: 0.4 }, { at: [-1.18, 0.5, 0.1], r: [0.4, 0.09, 0.6], k: 0.16, cut: true, one: true, rz: 0.4 }, { at: [0, -0.78, 0], r: [2.2, 0.7, 2.2], k: 0.04, cut: true, one: true, rz: 0.23 }], paint: [{ at: [0.3, 0.75, 0.2], r: 0.45, c: tone(o.hat, 1.4), a: 0.5, one: true }, { at: [-0.9, 0.1, 0], r: 0.6, c: tone(o.hat, 0.45), a: 0.7, one: true }] });
  cap.on('skin1', felt.geo);
  // Krempe: ein eingerollter, welliger Rand aus demselben Filz, am Rücken vermoost
  const brim = Array.from({ length: 17 }, (_, i): V3 => { const a = (i / 16 + 0.5) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); return [x * 0.95, 0.05 + x * 0.24 + Math.sin(a * 3 + 0.6) * 0.045, z * 0.98]; }), wine = tone(o.hat, 0.62); cap.line('skin1', brim, [0.13, 0.16, 0.125, 0.15, 0.135, 0.165, 0.13], [0x5a6a2c, blend(wine, 0x4a5a24, 0.5), tone(o.hat, 0.72), wine, tone(o.hat, 0.72), blend(wine, 0x4a5a24, 0.4), 0x5a6a2c], 8);
  const long = [1, 1.08, 1.2][t - 1], T: V3[] = [[-0.085, 0.79, 0], [-0.1, 0.835, 0], [-0.13, 0.885, 0], [-0.175, 0.93, 0.004], [-0.23, 0.955, 0.01], [-0.285, 0.945, 0.016], [-0.33, 0.905, 0.022], [-0.35, 0.86, 0.026]].map(([x, y, z]): V3 => [-0.09 + (x + 0.09) * long, 0.82 + (y - 0.82) * long, z]);
  hose(C2, 'skin1', T, [0.03, 0.088, 0.07, 0.074, 0.053, 0.056, 0.036, 0.026], [tone(o.hat, 0.7), o.hat, tone(o.hat, 0.85), tone(o.hat, 1.1), tone(o.hat, 0.8), o.hat, tone(o.hat, 0.7)], 10);
  const e = T[7]; hose(C2, 'skin1', [[e[0] + 0.004, e[1] + 0.014, e[2]], [e[0] - 0.002, e[1] - 0.006, e[2]], [e[0] - 0.004, e[1] - 0.022, e[2]]], [0.018, 0.038, 0.016], [wine, o.hat], 8); for (const s of [1, -1]) hose(C2, 'skin1', [[e[0] - 0.003, e[1] - 0.012, e[2]], [e[0] - 0.014, e[1] - 0.045, e[2] + 0.016 * s], [e[0] - 0.012, e[1] - 0.075, e[2] + 0.03 * s]], [0.014, 0.018, 0.004], [o.hat, wine], 6);
  // Naht vorn, Flicken, Pilze
  if (t < 3) { for (let i = 0; i < (fine.q ? 5 : 0); i++) { const u = i / 4, d = (z: number) => out(felt.hit([1.0 - u * 0.5, 0.5 + u * 0.42, -0.34 + u * 0.1 + z]), 0.03); cap.line('skin1', [d(-0.09), d(0), d(0.09)], [0.016, 0.026, 0.016], [0x4a1410], 4); }
    const p = patch(felt, [0.72, 0.62, 0.42], [-0.13, 0, 0.2], [-0.1, 0.2, -0.06], t === 1 ? 0x7a52a0 : 0xb07a34); cap.on('skin1', p.geo); sew(cap, p.edge, 0x3a2014);
    for (const [a, y, r] of t === 1 ? [[1.95, 0.24, 0.13], [2.3, 0.3, 0.09]] : [[-1.0, 0.3, 0.11], [-1.35, 0.28, 0.15], [-1.75, 0.34, 0.1]].slice(0, fine.q ? 3 : 1)) { const h = felt.hit([Math.cos(a), y, Math.sin(a)]); shroom(cap, h.p, [h.n[0] * 0.6, 0.8, h.n[2] * 0.6], r, 0xa8683a); } }

  if (t === 2) {
    // Beutesack auf dem Rücken: Schnur über der Brust, oben schaut die Beute heraus, hinten baumelt der Kochtopf
    const Z = local(B, [-0.27, 0.35, 0], 0.17), bag = flesh({ from: [0, -0.1, 0], far: 1.8, seg: seg(24, 28), skin: 0xb0905c, rough: 0.012, blobs: [{ at: [0, -0.25, 0], r: [0.86, 0.8, 1.05], one: true }, { at: [0.02, 0.45, 0], r: [0.55, 0.5, 0.6], k: 0.35, one: true }, { at: [0.02, 1.0, 0], r: [0.3, 0.3, 0.32], k: 0.2, one: true }, { at: [-0.45, -0.3, 0.75], r: [0.3, 0.32, 0.3], k: 0.25, one: true }, { at: [-0.3, 0.05, -0.8], r: [0.3, 0.26, 0.26], k: 0.25, one: true }, ...[0.6, 1.6, 2.6].map((a): Blob => ({ at: [Math.cos(a) * 0.6, 0.55, Math.sin(a) * 0.68], r: [0.08, 0.45, 0.08], k: 0.12, cut: true }))], paint: [{ at: [0, -0.9, 0], r: 0.8, c: 0x6a4e2c, a: 0.8, one: true }] }); Z.on('skin1', bag.geo);
    Z.line('skin1', Array.from({ length: 9 }, (_, i): V3 => [0.02 + Math.cos(i * 0.785) * 0.36, 0.84, Math.sin(i * 0.785) * 0.38]), [0.07], ROPE, 6); for (let i = 0; i < (fine.q ? 7 : 4); i++) { const a = i * (fine.q ? 0.9 : 1.57), x = Math.cos(a), z = Math.sin(a); Z.line('cloth', [[0.02 + x * 0.22, 0.88, z * 0.24], [0.02 + x * 0.38, 1.1, z * 0.4], [0.02 + x * 0.52, 1.28, z * 0.54]], [0.16, 0.19, 0.06], [0x9a7c4c, 0xc0a068], 6, 0.35); }
    Z.line('metal', [[0, 0.9, 0.25], [-0.02, 1.35, 0.42], [-0.03, 1.5, 0.48], [-0.04, 1.54, 0.5], [-0.05, 1.7, 0.56]], [0.07, 0.06, 0.09, 0.2, 0.17], [0xc88a2a, 0xf0c050], 8); Z.line('skin1', [[-0.05, 1.68, 0.55], [-0.06, 1.95, 0.64]], [0.085, 0.075], [0xe8dcb8, 0xf4ecd0], 7);                 // Kerzenständer
    Z.line('skin1', [[-0.05, 0.9, -0.2], [-0.08, 1.4, -0.34], [-0.1, 1.66, -0.44], [-0.1, 1.8, -0.5]], [0.05, 0.26, 0.22, 0.04], [0xe8d8b0, 0xb05a8a, 0x8a3a72], 9); for (const s of fine.q ? [-1, 0, 1] : [0]) Z.line('cloth', [[-0.1, 1.76, -0.48], [-0.14, 2.0, -0.55 + s * 0.12], [-0.26 - (s ? 0 : 0.1), 2.14, -0.58 + s * 0.28]], [0.04, 0.09, 0.01], [0x4a7a2a, 0x6aa03a], 5, 0.35);      // Rübe
    if (fine.q) { const p = patch(bag, [-0.7, -0.1, 0.35], [0.1, 0, 0.3], [0, 0.3, 0], 0x8a4a3a); Z.on('skin1', p.geo); sew(Z, p.edge, 0x3a2014); }
    const pot = local(B, [-0.38, 0.3, -0.13], 0.1); pot.line('metal', [[-0.02, -0.75, 0], [-0.02, -0.7, 0], [-0.01, -0.35, 0], [0, 0.1, 0], [0, 0.42, 0], [0, 0.5, 0], [0, 0.56, 0], [0, 0.5, 0]].map((q): V3 => [q[0] - 0.45, q[1], q[2] - 0.45]), [0.02, 0.5, 0.82, 0.85, 0.7, 0.78, 0.76, 0.55], [0x8a4a28, 0xc87840, 0xd88a50], 12); pot.line('skin1', [[-0.45, 0.45, -0.45], [-0.45, 0.52, -0.45]], [0.62, 0.5], [0x2a1810], 10); pot.line('metal', [[-0.45, 0.45, -1.15], [-0.42, 0.95, -0.85], [-0.4, 1.12, -0.45], [-0.42, 0.95, -0.05], [-0.45, 0.45, 0.25]], [0.05], [0x4a3a34], 5);
    trunk.line('skin1', [[-0.55, 0.72, 0.4], [-0.1, 0.86, 0.5], ...[[0.32, 0.6, 0.4], [0.55, 0.3, 0.1], [0.68, 0, -0.25], [0.5, -0.2, -0.62]].map(q => out(coat.near(q as V3), 0.04)), [-0.2, -0.2, -0.86], [-0.75, -0.05, -0.6]], [0.055], ROPE, 6);
  }
  if (t === 3) {
    // Rinde: ein Panzer über dem Kittel, vorn offen, und eine Eichelkappe, aus der die rote Mütze ragt
    trunk.on('skin1', flesh({ from: [0, 0.1, 0], far: 1.5, seg: seg(28, 34), skin: BARK[1], rough: 0.035, bark: true, odd: 0.2, blobs: [...g0(0.1).slice(0, 2), { at: [0, -0.66, 0], r: [2, 0.5, 2], k: 0.04, cut: true, one: true }, { at: [0.75, 0.25, 0], r: [0.5, 0.75, 0.13], k: 0.05, cut: true, one: true }], paint: [{ at: [0.6, 0.3, 0.3], r: 0.35, c: BARK[2], a: 0.7 }, { at: [-0.4, 0.5, 0.3], r: 0.4, c: 0x5a6a2c, a: 0.8 }] }).geo);
    for (let i = 0; i < 2; i++) trunk.line('skin1', [[0.7 - i * 0.02, 0.3 - i * 0.26, -0.24], [0.84 + i * 0.03, 0.24 - i * 0.2, 0], [0.7 - i * 0.02, 0.3 - i * 0.26, 0.24]], [0.04, 0.045, 0.04], ROPE, 6);
    const shell = (r: V3, low: number): Shape3 => ({ from: [0, 0.2, 0], far: 1.6, seg: seg(24, 34), skin: 0x7a5630, rough: 0.02, blobs: [{ at: [0, 0.1, 0], r, one: true }, { at: [0, low, 0], r: [2.4, 0.7, 2.4], k: 0.04, cut: true, one: true, rz: 0.24 }], paint: [{ at: [0, 1, 0], r: 0.8, c: BARK[2], a: 0.7, one: true }] });
    /** Schuppen wie am Becher einer Eichel, Reihe über Reihe versetzt. */
    const scales = (q: Local, h: Flesh, rows: [number, number][], tilt: number, size: number) => { for (const [j, [y, n0]] of rows.entries()) { const n = Math.round(n0 * [0.6, 0.8, 1, 1][fine.q]); for (let i = 0; i < n; i++) { const a = ((i + (j % 2) / 2) / n) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), w = h.hit([x, y + x * tilt, z]); q.line('skin1', [out(w, -0.03), [w.p[0] + x * size * 0.7, w.p[1] + size * 0.35, w.p[2] + z * size * 0.7], [w.p[0] + x * size * 0.75, w.p[1] + size * 1.5, w.p[2] + z * size * 0.75]], [size * 1.15, size * 0.95, size * 0.12], [BARK[0], BARK[1], 0xb08a50], 4); } } };
    const cup = flesh(shell([1.06, 0.62, 1.08], -0.5)); cap.on('skin1', cup.geo); scales(cap, cup, [[0.3, 16], [0.5, 15], [0.74, 11]], 0.3, 0.13);
    for (const s of [1, -1]) {
      cap.line('skin', [[-0.05, 0.35, 0.92 * s], [-0.02, 0.55, 1.2 * s], [0.05, 0.86, 1.36 * s], [0.12, 1.16, 1.34 * s]], [0.15, 0.13, 0.08, 0.006], THORN, 8);
      const N = b.part(s > 0 ? 'armR' : 'armL', [0.01, 0.39, s * 0.17]), sh = local(N, [0, 0.375, s * 0.185], 0.092), q = flesh({ from: [0, 0.2, 0], far: 1.4, seg: seg(16, 22), skin: BARK[1], rough: 0.05, bark: true, blobs: [{ at: [0, 0, 0], r: [0.95, 0.72, 0.9], one: true }, { at: [0, -0.85, -0.2 * s], r: [1.6, 0.7, 1.6], k: 0.05, cut: true, one: true, rx: -0.5 * s }], paint: [{ at: [0, 0.8, 0], r: 0.5, c: 0x66742e, a: 0.7, one: true }] }); sh.on('skin1', q.geo);
      for (const i of [-1, 0, 1]) sh.line('skin', [[i * 0.42, 0.32, s * 0.55], [i * 0.52, 0.6, s * 0.95], [i * 0.56, 1.0, s * 1.15]], [0.17, 0.12, 0.01], THORN, 6);
      gearArm(N, s);
    }
  } else for (const s of [1, -1]) gearArm(b.part(s > 0 ? 'armR' : 'armL', [0.01, 0.39, s * 0.17]), s);
  function gearArm(N: Add, s: number) {
    const h: V3 = [0.13, 0.215, 0.232 * s * (t === 3 ? 1.06 : 1)]; arm(N, s, o, t, h, s > 0 || t === 2); if (s > 0) gear(N, t, h, o);
    // Deckel des Kochtopfs als Schild
    if (s < 0 && t === 2) { const d = [0.86, 0.08, -0.5], P = (u: number): V3 => [h[0] + 0.05 + d[0] * u, h[1] + 0.01 + d[1] * u, h[2] + d[2] * u]; hose(N, 'metal', [P(0), P(0.006), P(0.014), P(0.022), P(0.034), P(0.042)], [0.02, 0.112, 0.116, 0.1, 0.05, 0.012], [0x7a4024, 0xc87840, 0xd88a50, 0xb06a38], 14, 1, 1.2); hose(N, 'skin1', [P(0.034), P(0.05), P(0.062), P(0.068)], [0.012, 0.022, 0.02, 0.003], WOOD, 8); }
  }
  return { b, h: [0.86, 0.9, 0.98][t - 1], hipY: 0.2, gait: G({ reach: 0.15, stand: 0.4, lift: 0.1, bob: 0.05, lean: 0.14, roll: 0.13, twist: 0.24 }) };
}
/** Der neue Wichtel in drei Fassungen. */
export const WICHTEL: Entwurf = { names: ['Lausbub', 'Plünderer', 'Wüterich'], from: [2, 6, 12], grown: [1, 1.08, 1.18], model: models('imp', draw) };
