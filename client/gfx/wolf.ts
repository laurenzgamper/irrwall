// Entwurf für den neuen Wolf: sehnig, tiefe Brust, schmale Flanke, langer Fang, Fell aus anliegenden Büscheln.
// Drei Fassungen: Streuner (Welle 3), Rudelwolf (Welle 8), Schattenwolf (Welle 13).
// Er hat dieselben Gelenke wie der bisherige Wolf in `creeps.ts`, darum läuft er mit demselben Galopp. Im Spiel steht er noch nicht.
import * as THREE from 'three';
import { Build, G } from './creeps.ts';
import type { Draw } from './creeps.ts';
import { fine, more } from './models.ts';
import type { Mat } from './models.ts';
import { flesh, mirror, tube } from './flesh.ts';
import type { Blob, Flesh, Shape3, Stain, V3 } from './flesh.ts';
import { globe, lids } from './eyes.ts';
import type { Eye } from './eyes.ts';
import { O, seg, tone, blend, set, hose, HORN, CLAW, models } from './brut.ts';
import type { Entwurf, Tier } from './brut.ts';

/** `bulk`: Breite von Brust und Schultern. `mane`: Länge des Kragens. `coat`: Länge des übrigen Fells. */
interface Look { fur: number; dark: number; pale: number; bulk: number; mane: number; coat: number; tail: number; fang: number; eye: Partial<Eye> }
const LOOK: Record<Tier, Look> = {
  1: { fur: 0x7485a6, dark: 0x2e3a5a, pale: 0xd0d6e0, bulk: 0.86, mane: 0.085, coat: 0.07, tail: 0.8, fang: 0.17, eye: { iris: 0xe09a1c, white: 0xb8a888, wide: 0.72, pupil: 0.36, glow: 0, up: 0.56, low: 0.4, mood: 0.22 } },
  2: { fur: 0x566890, dark: 0x1a2340, pale: 0xc8d0e0, bulk: 1.04, mane: 0.125, coat: 0.085, tail: 1, fang: 0.22, eye: { iris: 0xf0a010, white: 0xa89470, wide: 0.72, pupil: 0.33, glow: 1, up: 0.5, low: 0.36, mood: 0.42 } },
  3: { fur: 0x222b4c, dark: 0x0a0e20, pale: 0x5a688c, bulk: 1.24, mane: 0.15, coat: 0.095, tail: 1.15, fang: 0.28, eye: { iris: 0xff8a10, white: 0x584038, wide: 0.76, pupil: 0.34, glow: 2, up: 0.48, low: 0.34, mood: 0.58 } },
};

// ---------- Fell ----------
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], go = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Fell auf einer Haut: `n` Büschel im Strich `dir`. `len` und `lift` dürfen vom Ort abhängen, Länge 0 lässt die Stelle frei. `pair` spiegelt links und rechts. */
interface Coat { n: number; dir: V3 | ((p: V3) => V3); len: number | ((p: V3, n: V3) => number); w: number; lift?: number; seed?: number; pair?: boolean; tip?: number }
/**
 * Die Büschel sitzen gleichmässig auf dem Netz der Haut und nehmen ihre Farbe an: So wandert die Zeichnung ins Fell, und wo es dünn ist, sieht man kein Loch.
 * Die Büschel liegen an, darum genügt ihre Aussenseite (`skin0` statt `cloth` spart die Hälfte der Dreiecke).
 * Jedes Büschel sind drei Spitzen aus einem Ansatz. Das Licht folgt der Haut darunter, nicht jedem einzelnen Halm.
 */
function coat(g: THREE.BufferGeometry, o: Coat): THREE.BufferGeometry {
  let s = (o.seed ?? 5) * 7919 + 3; const rn = () => (s = (s * 16807) % 2147483647) / 2147483647, A = g.attributes.position, B = g.attributes.normal, C = g.attributes.tint, X = g.index!, sum: number[] = [], N = Math.round((o.n / (o.pair ? 2 : 1)) * [0.34, 0.5, 1, 1.35][fine.q]), wide = o.w * [1.55, 1.35, 1.04, 0.9][fine.q];
  const at = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number): V3 => [a.getX(i), a.getY(i), a.getZ(i)], len = (p: V3, n: V3) => (typeof o.len === 'number' ? o.len : o.len(p, n));
  let all = 0; for (let i = 0; i < X.count; i += 3) { const a = at(A, X.getX(i)), b = at(A, X.getX(i + 1)), c = at(A, X.getX(i + 2)), m: V3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]; all += (o.pair && m[2] < 0) || len(m, at(B, X.getX(i))) <= 0 ? 0 : Math.hypot(...cross(go(b, a, -1), go(c, a, -1))); sum.push(all); }
  const pick = (): [V3, V3, V3] => { const v = rn() * all; let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < v) lo = m + 1; else hi = m; } let a = rn(), b = rn(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const mix = (q: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): V3 => go(go(go(O, at(q, X.getX(lo * 3)), 1 - a - b), at(q, X.getX(lo * 3 + 1)), a), at(q, X.getX(lo * 3 + 2)), b); return [mix(A), unit(mix(B)), mix(C)]; };
  const m = [1, 2, 2, 3][fine.q], P: number[] = [], M: number[] = [], T: number[] = [], U: number[] = [], I: number[] = [], done: V3[] = [], tip = o.tip ?? 1.18;
  for (let i = 0; i < N && all > 0; i++) {
    // Aus fünf Plätzen den freisten nehmen: Das verteilt gleichmässig, ohne Reihen zu bilden
    let best = pick(), room = -1; for (let q = 0; q < 5; q++) { const c = q ? pick() : best; let d = 9; for (const e of done) d = Math.min(d, (e[0] - c[0][0]) ** 2 + (e[1] - c[0][1]) ** 2 + (e[2] - c[0][2]) ** 2); if (d > room) { room = d; best = c; } }
    const [p, n, c] = best, L = len(p, n) * (0.84 + rn() * 0.32), w = wide * (0.9 + rn() * 0.35), v = 0.92 + rn() * 0.16, turn = Math.sin(p[0] * 11 + p[1] * 9 + Math.abs(p[2]) * 13) * 0.22 * (p[2] < 0 ? -1 : 1), spin = (rn() - 0.5) * 0.3; done.push(p); if (L <= 0) continue;
    const d0 = typeof o.dir === 'function' ? o.dir(p) : o.dir, flat = unit(go(d0, n, -dot(d0, n))), side = cross(flat, n), d = unit(go(go(flat, n, o.lift ?? 0.3), side, spin)), r = unit(cross(d, n)), up = cross(r, d), root = go(p, n, -w * 0.18), dip = (o.lift ?? 0.3) * 0.8;
    for (const z of o.pair ? [1, -1] : [1]) for (const h of [-1, 0, 1]) { const k0 = P.length / 3, l = L * (h ? 0.78 + ((i + h) % 3) * 0.06 : 1), lean = h * (0.12 + ((i * 3 + h + 3) % 4) * 0.03); for (let j = 0; j <= m; j++) { const t = j / m, b = w * 0.52 * (1 - t ** 1.6) ** 0.85, x = h * w * 0.5 + (lean * t * (1 - 0.5 * t) + turn * t * t) * l, k = (0.72 + (tip - 0.72) * t) * v, y = -l * dip * t * t + (h ? 0 : w * 0.1); for (const e of j < m ? [-1, 1] : [0]) { const f = go(go(go(root, d, l * t), up, y), r, x + b * e), q = unit(go(go(n, d, 0.2), r, (e * 0.4 + h * 0.3) * (1 - t * 0.5))); P.push(f[0], f[1], f[2] * z); M.push(q[0], q[1], q[2] * z); T.push(c[0] * k, c[1] * k, c[2] * k); U.push(0.5 + e / 2, t); } } for (let j = 0; j < m; j++) { const a = k0 + j * 2, tri = (x: number, y: number, q: number) => (z > 0 ? I.push(x, y, q) : I.push(x, q, y)); tri(a, a + 1, a + 2); if (j < m - 1) tri(a + 1, a + 3, a + 2); } }
  }
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); f.setAttribute('tint', new THREE.Float32BufferAttribute(T, 3)); f.setIndex(I); return f;
}
/** Formt einen Körperteil viermal so gross und verkleinert ihn dann: So stimmen Poren und Schatten in den Falten auch an dünnen Läufen. */
const Z = 4, big = (v: V3): V3 => [v[0] * Z, v[1] * Z, v[2] * Z];
function form(o: Shape3): { geo: THREE.BufferGeometry; hit: Flesh['hit'] } { const f = flesh({ ...o, from: big(o.from ?? O), far: (o.far ?? 0.5) * Z, blobs: o.blobs.map(b => ({ ...b, at: big(b.at), r: big(b.r), k: (b.k ?? 0.03) * Z })), paint: (o.paint ?? []).map(q => ({ ...q, at: big(q.at), r: q.r * Z })) }); f.geo.scale(1 / Z, 1 / Z, 1 / Z); return { geo: f.geo, hit: t => { const { p, n } = f.hit(big(t)); return { p: [p[0] / Z, p[1] / Z, p[2] / Z], n }; } }; }

// ---------- Kopf ----------
/** Kopf in Kopfradien um seine Mitte. Unterkiefer und Kopf teilen sich dieselben Masse, damit das Maul schliesst. */
const HEAD: V3 = [0.415, 0.685, 0], R = 0.17, EYE: V3 = [0.575, 0.2, 0.39], EYES = 0.19;
function skull(t: Tier, o: Look): Shape3 {
  const w = [0.92, 1.04, 1.16][t - 1], brow = [0.85, 1.1, 1.35][t - 1], B: Blob[] = [
    { at: [-0.12, 0.16, 0], r: [0.74, 0.6, 0.64 * w], one: true }, { at: [-0.35, -0.2, 0], r: [0.6, 0.55, 0.55 * w], k: 0.3, one: true }, { at: [0.08, -0.2, 0.36 * w], r: [0.44, 0.34, 0.3], k: 0.25 },
    // Fang: hinten hoch, vorn stumpf, auf dem Rücken eine Kante
    { at: [0.92, -0.14, 0], r: [0.62, 0.3, 0.33 * w], k: 0.26, one: true, rz: -0.1 }, { at: [1.38, -0.17, 0], r: [0.5, 0.245, 0.27 * w], k: 0.16, one: true }, { at: [1.1, 0.06, 0], r: [0.75, 0.1, 0.11], k: 0.14, one: true, rz: -0.1 },
    { at: [1.8, -0.02, 0], r: [0.15, 0.135, 0.17], k: 0.06, one: true }, { at: [1.32, -0.34, 0.19 * w], r: [0.48, 0.17, 0.1], k: 0.08 }, { at: [0.88, -0.34, 0.27 * w], r: [0.3, 0.13, 0.08], k: 0.1, rz: 0.12 },
    // Brauen, Augenhöhlen, Furche in der Stirn
    { at: [0.5, 0.45, 0.32], r: [0.3 * brow, 0.12 * brow, 0.21], k: 0.14, rx: -0.3, ry: 0.4, rz: -0.24 }, { at: [0.84, 0.18, 0.5], r: [0.3, 0.19, 0.2], k: 0.12, cut: true }, { at: [0.48, 0.74, 0], r: [0.4, 0.14, 0.05], k: 0.14, cut: true, one: true, rz: -0.35 },
    // Gaumen: darunter liegt der Unterkiefer
    { at: [1.25, -0.65, 0], r: [0.95, 0.22, 0.5], k: 0.05, cut: true, one: true }, { at: [1.96, -0.03, 0.085], r: [0.08, 0.045, 0.042], k: 0.03, cut: true }, { at: [1.96, -0.2, 0], r: [0.16, 0.12, 0.012], k: 0.03, cut: true, one: true },
    ...(t > 1 ? [0, 1].map((i): Blob => ({ at: [1.02 + i * 0.17, 0.1 - i * 0.03, 0.2], r: [0.03, 0.12, 0.13], k: 0.05, cut: true, rz: 0.4 })) : []),
  ];
  const P: Stain[] = [
    { at: [0.1, 0.8, 0], r: 0.6, c: o.dark, a: 0.8, one: true }, { at: [0.75, 0.3, 0], r: 0.3, c: o.dark, a: 0.7, one: true }, { at: [1.25, 0.14, 0], r: 0.26, c: o.dark, a: 0.6, one: true },
    { at: [1.2, -0.28, 0.28], r: 0.42, c: o.pale, a: 0.95 }, { at: [1.65, -0.2, 0.2], r: 0.24, c: o.pale, a: 0.8 }, { at: [0.55, -0.35, 0.5], r: 0.42, c: o.pale, a: 0.95 }, { at: [0.0, -0.75, 0.2], r: 0.6, c: o.pale, a: 0.95 }, { at: [0.52, 0.56, 0.32], r: 0.15, c: o.pale, a: 0.75 },
    { at: [0.72, 0.18, 0.38], r: 0.19, c: tone(o.dark, 0.6), a: 0.8 }, { at: [0.95, 0.08, 0.27], r: 0.14, c: tone(o.dark, 0.6), a: 0.7 },
    { at: [1.92, 0.0, 0], r: 0.2, c: 0x0c0a10, a: 1, one: true }, { at: [1.92, 0.0, 0], r: 0.15, c: 0x0c0a10, a: 1, one: true }, ...[1.75, 1.5, 1.25, 1.0, 0.75].map((x, i): Stain => ({ at: [x, -0.44, 0.14 + i * 0.04], r: 0.09, c: 0x120c14, a: 0.95 })), { at: [1.3, -0.42, 0], r: 0.16, c: 0x5a1a22, a: 0.9, one: true },
  ];
  return { from: [0.25, -0.08, 0], far: 2.4, seg: seg(58, 48), skin: o.fur, rough: 0.006, blobs: B, paint: P };
}
/** Unterkiefer: schmal, vorn ein Kinn, innen eine Mulde für die Zunge. */
const jawShape = (o: Look, w: number): Shape3 => ({ from: [0.75, -0.6, 0], far: 1.6, seg: seg(26, 24), skin: blend(o.pale, o.fur, 0.35), rough: 0.005, blobs: [{ at: [0.32, -0.5, 0], r: [0.42, 0.24, 0.4 * w], one: true }, { at: [0.95, -0.57, 0], r: [0.8, 0.17, 0.25 * w], k: 0.16, one: true }, { at: [1.55, -0.55, 0], r: [0.2, 0.125, 0.15], k: 0.1, one: true }, { at: [1.2, -0.42, 0], r: [0.62, 0.09, 0.12], k: 0.05, cut: true, one: true }],
  paint: [{ at: [1.2, -0.42, 0], r: 0.2, c: 0x4a141c, a: 1, one: true }, { at: [0.85, -0.42, 0], r: 0.22, c: 0x4a141c, a: 1, one: true }, ...[0.75, 1.0, 1.25, 1.5].map((x, i): Stain => ({ at: [x, -0.46, 0.22 - i * 0.025], r: 0.085, c: 0x120c14, a: 0.95 })), { at: [1.74, -0.48, 0], r: 0.09, c: 0x120c14, a: 0.9, one: true }, { at: [0.2, -0.6, 0.4], r: 0.3, c: o.fur, a: 0.5 }] });
/** Ohr: aufrechte, spitze Schale, offen nach vorn. `torn` reisst den äusseren Rand ein. */
const earShape = (o: Look, torn: boolean): Shape3 => ({ from: [-0.02, -0.35, 0], far: 1.8, seg: [seg(20, 0)[0], [8, 16, 24, 40][fine.q]], skin: blend(o.fur, o.dark, 0.6), rough: 0.006, blobs: [{ at: [0, -0.45, 0], r: [0.28, 0.5, 0.4], one: true }, { at: [-0.02, 0.15, 0], r: [0.15, 0.66, 0.34], k: 0.16, one: true }, { at: [-0.04, 0.6, 0], r: [0.08, 0.52, 0.13], k: 0.2, one: true }, { at: [0.2, -0.1, 0], r: [0.19, 0.5, 0.25], k: 0.06, cut: true, one: true }, { at: [0.12, 0.38, 0], r: [0.12, 0.36, 0.14], k: 0.06, cut: true, one: true }, ...(torn ? [{ at: [0, 0.58, 0.27], r: [0.5, 0.36, 0.2], k: 0.02, cut: true, one: true, rx: 0.25 }] as Blob[] : [])],
  paint: [{ at: [0.08, -0.1, 0], r: 0.34, c: blend(o.pale, 0xc89a98, 0.45), a: 0.95, one: true }, { at: [0.05, 0.35, 0], r: 0.2, c: blend(o.pale, 0xb88888, 0.4), a: 0.8, one: true }, { at: [-0.05, 1.0, 0], r: 0.3, c: o.dark, a: 0.9, one: true }] });

// ---------- Läufe ----------
/** Vorder- und Hinterlauf. Gelenke und Längen sind dieselben wie bei `Build.leg` mit `bend` -1: Vorn ist das Knie der Ellbogen, hinten das Sprunggelenk. */
function legs(b: Build, o: Look, t: Tier) {
  const w = [0.9, 1.04, 1.22][t - 1], low0 = blend(o.fur, o.pale, 0.25), foot = blend(o.fur, o.pale, 0.5), z = 0.12, y = 0.46;
  for (const hind of [false, true]) {
    const x = hind ? -0.28 : 0.2, r = hind ? 0.074 : 0.066, l = (y - r * 0.6) * 0.545, K = y - l, Y = y - 2 * l, half: [string, Mat, THREE.BufferGeometry][] = [];
    const upper = form(hind
      ? { from: [x + 0.01, 0.39, z - 0.005], far: 0.32, seg: seg(20, 20), skin: o.fur, rough: 0.006, blobs: [{ at: [x + 0.005, 0.465, z - 0.026], r: [0.095, 0.118, 0.054 * w], one: true, rx: -0.24 }, { at: [x + 0.02, 0.37, z - 0.002], r: [0.078 * w, 0.1, 0.044 * w], k: 0.05, one: true, rz: 0.2 }, { at: [x + 0.012, 0.29, z], r: [0.036 * w, 0.085, 0.028 * w], k: 0.05, one: true, rz: 0.12 }, { at: [x - 0.004, K + 0.008, z], r: [0.031, 0.034, 0.025], k: 0.03, one: true }], paint: [{ at: [x - 0.02, K, z], r: 0.09, c: low0, a: 0.9, one: true }, { at: [x, 0.36, z - 0.08], r: 0.1, c: o.pale, a: 0.7, one: true }, { at: [x - 0.02, 0.6, z], r: 0.1, c: o.dark, a: 0.6, one: true }] }
      : { from: [x, 0.42, z - 0.01], far: 0.32, seg: seg(20, 20), skin: o.fur, rough: 0.006, blobs: [{ at: [x - 0.002, 0.478, z - 0.03], r: [0.074, 0.098, 0.05 * w], one: true, rx: -0.22 }, { at: [x, 0.375, z - 0.004], r: [0.052 * w, 0.11, 0.041 * w], k: 0.05, one: true }, { at: [x - 0.006, K + 0.015, z], r: [0.034, 0.05, 0.03], k: 0.04, one: true }], paint: [{ at: [x, K, z], r: 0.09, c: low0, a: 0.9, one: true }, { at: [x, 0.36, z - 0.07], r: 0.1, c: o.pale, a: 0.7, one: true }] });
    half.push(['', 'skin0', upper.geo], ['', 'skin0', coat(upper.geo, { n: 95, dir: [-0.55, -1, 0], w: 0.024, lift: 0.22, seed: hind ? 11 : 12, len: p => (p[1] < K - 0.012 ? 0 : o.coat * (0.5 + 0.5 * Math.min(1, (p[1] - K) / 0.2)) * (p[0] < x - 0.02 ? 1.15 : 0.85)) })]);
    // Lauf: sehnig, vorn mit Handwurzel, hinten ein gerader Mittelfuss
    const run: V3[] = hind ? [[x - 0.006, K + 0.018, z], [x - 0.006, K - 0.03, z], [x, K - l * 0.55, z], [x + 0.004, Y + 0.012, z]] : [[x - 0.004, K + 0.03, z], [x, K - 0.03, z], [x + 0.002, K - l * 0.62, z], [x + 0.002, K - l * 0.78, z], [x + 0.004, Y + 0.012, z]], rad = (hind ? [0.024, 0.0265, 0.021, 0.026] : [0.026, 0.031, 0.023, 0.027, 0.025]).map(v => v * (0.55 + w * 0.45)), S = (n: number) => Math.max(3, Math.round(run.length * [1, 1.6, 2.6, 4][n]));
    const lower = tube(run, rad, more(10, 0.6), [low0, blend(low0, foot, 0.5), foot], [1], 1, S(fine.q)); half.push(['k', 'skin0', lower], ['k', 'skin0', coat(lower, { n: 46, dir: [-0.5, -1, 0], w: 0.018, lift: 0.2, seed: 21, len: p => (p[1] < Y + 0.035 ? 0 : (p[0] < x ? 0.055 : 0.04)) })]);
    // Pfote mit vier Zehen und Krallen
    const paw = flesh({ seg: seg(11, 17), skin: foot, rough: 0.008, blobs: [{ at: [-0.05, 0.05, 0], r: [0.42, 0.42, 0.4], one: true }, { at: [0.3, -0.12, 0], r: [0.5, 0.34, 0.5], k: 0.25, one: true }], paint: [{ at: [0.2, -0.55, 0], r: 0.45, c: o.dark, a: 0.7, one: true }] }).geo; paw.scale(0.078 * w, 0.078, 0.078 * w); paw.translate(x + 0.012, Y - 0.006, z); half.push(['f', 'skin0', paw], ['f', 'skin0', coat(paw, { n: 34, dir: [1, -0.4, 0], w: 0.02, lift: 0.14, seed: 23, len: (p, n) => (n[1] < -0.2 || p[0] > x + 0.06 ? 0 : 0.034) })]);
    for (const q of [-1.5, -0.5, 0.5, 1.5]) { const d = q * 0.021 * w, in0 = Math.abs(q) < 1 ? 0.012 : 0, toe: V3[] = [[x + 0.025, Y - 0.004, z + d * 0.8], [x + 0.055 + in0, Y - 0.002, z + d * 1.05], [x + 0.085 + in0, Y - 0.022, z + d * 1.12]], n = [3, 4, 5, 7][fine.q]; half.push(['f', 'skin0', tube(toe, [0.014 * w, 0.0185 * w, 0.013 * w], more(6, 0.4), [foot, blend(foot, o.fur, 0.35)], [1], 1, n)], ['f', 'skin', tube([[x + 0.08 + in0, Y - 0.014, z + d * 1.12], [x + 0.1 + in0, Y - 0.018, z + d * 1.15], [x + 0.115 + in0 + t * 0.004, Y - 0.037, z + d * 1.17]], [0.009, 0.0075, 0.0015], more(4, 0.4), t === 3 ? [0x0c0a12, 0x2a2430, 0x6a6070] : CLAW, [1], 1, n)]); }
    for (const s of [1, -1]) { const name = (hind ? 'hind' : 'leg') + (s > 0 ? 'R' : 'L'), Q: Record<string, ReturnType<Build['part']>> = { '': b.part(name, [x, y, z * s], ''), k: b.part(name + 'k', [x, K, z * s], name), f: b.part(name + 'f', [x, Y, z * s], name + 'k') }; b.legs.push({ name, x, y, z: z * s, r, phase: hind ? (s > 0 ? 3.1 : 3.8) : s > 0 ? 0 : 0.75, bend: -1 }); for (const [k, m, g] of half) set(Q[k], m, s > 0 ? g : mirror(g)); }
  }
}

function draw(t: Tier): Draw {
  const b = new Build(), o = LOOK[t], W = o.bulk, D = 0.75 + W * 0.25, B = b.part('body', [0, 0.5, 0], ''), M = b.part('rump', [-0.06, 0.52, 0]), H = b.part('head', [0.3, 0.62, 0]), J = b.part('jaw', [0.46, 0.59, 0], 'head'), T = b.part('tail', [-0.4, 0.56, 0], 'rump'), T2 = b.part('tail2', [-0.6, 0.64, 0], 'tail');
  legs(b, o, t);
  // Rumpf vorn: tiefe Brust, Widerrist, Hals. Die Lende ist um das Gelenk herum rund und steckt im hinteren Teil, darum öffnet sich beim Galopp keine Naht
  const loin = (g: number): Blob => ({ at: [-0.06, 0.545, 0], r: [0.135 + g, 0.115 * D + g, 0.088 * W + g], k: 0.09, one: true });
  const front = form({ from: [0.1, 0.55, 0], far: 0.62, seg: seg(32, 36), skin: o.fur, rough: 0.008, blobs: [{ at: [0.12, 0.525, 0], r: [0.2, 0.19 * D, 0.128 * W], one: true }, { at: [0.2, 0.45, 0], r: [0.115, 0.13 * D, 0.085 * W], k: 0.08, one: true }, loin(0.004), { at: [0.11, 0.655 + t * 0.006, 0], r: [0.14, 0.07 * D, 0.066 * W], k: 0.08, one: true, rz: 0.12 }, { at: [0.17, 0.55, 0.085 * W], r: [0.085, 0.13, 0.05], k: 0.06, rz: -0.2 }, { at: [0.27, 0.62, 0], r: [0.17, 0.115 * D, 0.095 * W], k: 0.09, one: true, rz: 0.4 }],
    paint: [...[0.32, 0.2, 0.08, -0.04, -0.16].map((x, i): Stain => ({ at: [x, 0.75 - i * 0.015, 0], r: 0.135, c: o.dark, a: 0.88, one: true })), { at: [0.36, 0.48, 0], r: 0.15, c: o.pale, a: 0.95, one: true }, { at: [0.2, 0.3, 0], r: 0.14, c: o.pale, a: 0.9, one: true }, { at: [0, 0.37, 0], r: 0.13, c: o.pale, a: 0.85, one: true }] });
  const back = form({ from: [-0.2, 0.54, 0], far: 0.42, seg: seg(25, 32), skin: o.fur, rough: 0.008, blobs: [loin(0), { at: [-0.23, 0.54, 0], r: [0.15, 0.125 * D, 0.1 * W], k: 0.09, one: true }, { at: [-0.27, 0.5, 0.06 * W], r: [0.1, 0.13, 0.055], k: 0.06 }, { at: [-0.36, 0.57, 0], r: [0.075, 0.055, 0.05], k: 0.07, one: true }], paint: [...[-0.06, -0.17, -0.28, -0.38].map((x, i): Stain => ({ at: [x, 0.7 - i * 0.012, 0], r: 0.135, c: o.dark, a: 0.88, one: true })), { at: [-0.08, 0.38, 0], r: 0.13, c: o.pale, a: 0.8, one: true }, { at: [-0.4, 0.45, 0], r: 0.1, c: o.pale, a: 0.85, one: true }] });
  set(B, 'skin0', front.geo); set(M, 'skin0', back.geo); const down: V3 = [-1, -0.6, 0];
  set(B, 'skin0', coat(front.geo, { n: 420, dir: down, w: 0.032, lift: 0.24, seed: 3, len: p => (p[0] < -0.14 ? 0 : o.coat * (p[1] > 0.66 ? 1.2 : 1)) })); set(M, 'skin0', coat(back.geo, { n: 300, dir: down, w: 0.031, lift: 0.22, seed: 4, len: p => (p[0] > -0.05 ? 0 : o.coat * (p[1] > 0.62 ? 1.15 : 1)) }));
  // Kragen: lange Büschel rund um Hals und Brust, am Nacken gesträubt
  set(B, 'skin0', coat(front.geo, { n: [150, 260, 320][t - 1], dir: [-1, -0.75, 0], w: 0.036, lift: 0.42, seed: 7, tip: 1.3, len: p => (p[0] < 0.17 - (p[1] > 0.66 ? 0.12 : 0) ? 0 : o.mane * (p[0] > 0.36 ? 0.75 : 1)) }));

  // Kopf
  const f = flesh(skull(t, o)), at = (p: V3): V3 => [HEAD[0] + p[0] * R, HEAD[1] + p[1] * R, HEAD[2] + p[2] * R], put = (N: typeof H, m: Mat, g: THREE.BufferGeometry, p: V3 = O, lit = 1.12) => set(N, m, g, at(p), O, R, lit), strand = (N: typeof H, m: Mat, pts: V3[], rad: number[], c: number[], n = 7, flat = 1) => put(N, m, tube(pts, rad, more(n, 0.4), c, [1], flat, [3, 4, 6, 9][fine.q])); put(H, 'skin0', f.geo);
  const clear = (p: V3) => Math.hypot(p[0] - EYE[0] - 0.05, (p[1] - EYE[1]) * 1.1, Math.abs(p[2]) - EYE[2]);
  put(H, 'skin0', coat(f.geo, { n: 360, pair: true, dir: p => [-1, p[1] > 0.25 ? 0.05 : -0.35, p[2] * 0.5], w: 0.105, lift: 0.1, seed: 5, len: p => (p[0] > 1.62 || clear(p) < 0.3 || p[1] < (p[0] > 0.6 ? -0.3 : -0.55) ? 0 : p[0] > 0.9 ? 0.11 : p[0] > 0.3 ? 0.18 : 0.32) }));
  // Backenbart: lange, helle Büschel hinter dem Kiefer
  put(H, 'skin0', coat(f.geo, { n: [90, 130, 150][t - 1], pair: true, dir: p => [-0.9, -0.75, p[2]], w: 0.17, lift: 0.5, seed: 6, tip: 1.25, len: p => (p[0] > 0.3 || p[0] < -0.75 || p[1] > 0.1 ? 0 : 0.45 + t * 0.09) }));
  const E: Eye = { iris: 0xe09a1c, white: 0xb8a888, shape: 'round', lid: tone(o.dark, 0.85), rim: 0x140c12, lash: 0x08060a, turn: 0.5, tilt: 0.36, span: 0.92, fat: 1.12, ...o.eye }, jw = [0.92, 1.04, 1.16][t - 1], jaw = flesh(jawShape(o, jw)).geo; put(J, 'skin0', jaw); put(J, 'skin0', coat(jaw, { n: 60, pair: true, dir: [-1, -0.5, 0], w: 0.12, lift: 0.25, seed: 8, len: p => (p[0] > 0.9 || p[1] > -0.5 ? 0 : 0.32) }));
  strand(J, 'skin2', [[0.5, -0.5, 0], [0.9, -0.44, 0], [1.3, -0.42, 0], [1.6, -0.45, 0]], [0.1, 0.12, 0.115, 0.05], [0x7a2430, 0xb84a58, 0xcc6070], 9, 0.35);
  const ivory = t === 3 ? [0x8a7a60, 0xd0c4a8, 0xe8e0cc] : [0xa89878, 0xe8dfc8, 0xf4eee0], F = o.fang;
  for (const s of [1, -1]) {
    const p: V3 = [EYE[0], EYE[1], EYE[2] * s]; put(H, 'eye', globe(EYES, E, s), p); put(H, 'skin0', lids(EYES, E, s, q => { const n = f.near([q[0] + p[0], q[1] + p[1], q[2] + p[2]]); return { ...n, p: [n.p[0] - p[0], n.p[1] - p[1], n.p[2] - p[2]] }; }), p);
    // Fangzähne oben und unten, dazwischen Schneidezähne, dahinter die Reisszähne
    strand(H, 'skin', [[1.66, -0.32, 0.15 * jw * s], [1.7, -0.42 - F * 0.4, 0.185 * jw * s], [1.64, -0.4 - F, 0.18 * jw * s]], [0.05, 0.043, 0.004], ivory, 7); strand(J, 'skin', [[1.56, -0.52, 0.12 * s], [1.61, -0.45 + F * 0.3, 0.145 * s], [1.57, -0.47 + F * 0.75, 0.145 * s]], [0.042, 0.035, 0.004], ivory, 7);
    if (fine.q) { for (const z of [0.03, 0.085]) strand(H, 'skin', [[1.79 - z * 0.4, -0.33, z * s], [1.8 - z * 0.4, -0.42, z * s], [1.78 - z * 0.4, -0.47, z * s]], [0.026, 0.023, 0.005], ivory, 5); for (const [x, l] of [[1.42, 0.09], [1.24, 0.11], [1.04, 0.15]] as const) { const z = (0.15 + (1.6 - x) * 0.14) * jw * s; strand(H, 'skin', [[x, -0.36, z], [x, -0.42 - l * 0.4, z * 1.02], [x - 0.02, -0.41 - l, z]], [0.05, 0.036, 0.004], ivory, 5); strand(J, 'skin', [[x - 0.08, -0.56, z * 0.72], [x - 0.08, -0.48, z * 0.74], [x - 0.09, -0.44 + l * 0.5, z * 0.73]], [0.05, 0.036, 0.004], ivory, 5); } }
    const N = b.part(s > 0 ? 'earR' : 'earL', [0.36, 0.78, s * 0.09], 'head'), g = flesh(earShape(o, t === 2 && s < 0)).geo, fur = coat(g, { n: 40, dir: [0, 1, 0], w: 0.13, lift: 0.2, seed: 9, len: (q, n) => (q[0] > 0 && q[1] < 0.15 && q[1] > -0.5 && Math.abs(q[2]) > 0.12 && n[0] > 0 && !(t === 2 && s < 0 && q[2] > 0) ? 0.42 : 0) }); for (const [m, q] of [['skin0', g], ['skin0', fur]] as [Mat, THREE.BufferGeometry][]) set(N, m, s > 0 ? q : mirror(q), [0.345, 0.82, s * 0.087], [s * 0.34, s * -0.35, 0.1], [0.12, 0.108, 0.135]);
  }
  // Narbe quer über den Fang
  if (t === 2) strand(H, 'skin0', ([[0.98, 0.3, -0.2], [1.08, 0.3, -0.06], [1.2, 0.2, 0.08], [1.3, 0.05, 0.22], [1.38, -0.12, 0.3]] as V3[]).map(q => { const { p, n } = f.hit(q); return go(p, n, -0.012); }), [0.006, 0.034, 0.044, 0.036, 0.006], [0x9a7886, 0xd8b4ba, 0x9a7886], 7);
  // Knochenstacheln: brechen entlang der Wirbel durch das Fell
  if (t === 3) for (let i = 0; i < 8; i++) { const x = 0.26 - i * 0.075, on = x > -0.09, { p, n } = (on ? front : back).hit([x, 1.2, 0]), l = 0.09 + 0.09 * Math.sin(Math.PI * (0.18 + i * 0.09)); hose(on ? B : M, 'skin', [[x, p[1] - 0.03, 0], [x - l * 0.12, p[1] + l * 0.5, 0], [x - l * 0.55, p[1] + l * (0.95 + n[1] * 0.05), 0]], [0.026, 0.019, 0.002], HORN, 8); }

  // Schwanz: buschig, in der Mitte am dicksten, dunkle Spitze
  const V = o.tail, t1: V3[] = [[-0.33, 0.55, 0], [-0.41, 0.572, 0], [-0.51, 0.615, 0], [-0.62, 0.645, 0]], t2: V3[] = [[-0.58, 0.638, 0], [-0.67, 0.643, 0], [-0.77, 0.6, 0], [-0.86, 0.52, 0]], a1 = tube(t1, [0.042, 0.042 * V, 0.052 * V, 0.056 * V], more(10, 0.6), [o.dark, o.fur, o.fur], [1], 1, [4, 7, 10, 16][fine.q]), a2 = tube(t2, [0.054 * V, 0.055 * V, 0.04 * V, 0.006], more(10, 0.6), [o.fur, blend(o.fur, o.dark, 0.4), o.dark], [1], 1, [4, 7, 10, 16][fine.q]);
  set(T, 'skin0', a1); set(T2, 'skin0', a2); set(T, 'skin0', coat(a1, { n: 120, dir: [-1, 0.2, 0], w: 0.034, lift: 0.34, seed: 13, len: p => (p[0] > -0.36 ? 0 : 0.1 * V) })); set(T2, 'skin0', coat(a2, { n: 130, dir: p => [-1, p[0] < -0.72 ? -0.55 : -0.05, 0], w: 0.034, lift: 0.36, seed: 14, len: 0.12 * V }));
  return { b, h: [0.95, 0.97, 1][t - 1], hipY: 0.5, gait: G({ reach: 0.27, stand: 0.34, lift: 0.14, bob: 0.06, lean: 0.03, roll: 0.03, twist: 0.02, rock: 0.15 }) };
}
/** Der neue Wolf in drei Fassungen. */
export const WOLF: Entwurf = { names: ['Streuner', 'Rudelwolf', 'Schattenwolf'], from: [3, 8, 13], grown: [1, 1.1, 1.24], model: models('wolf', draw) };
