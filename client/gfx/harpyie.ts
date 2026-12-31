// Entwurf für die neue Harpyie: ein wilder Vogelmensch, mehr Raubvogel als Frau. Schmales, zorniges Gesicht mit Hakenschnabel, Federkamm, Halskragen.
// Drei Fassungen: Nestling (Welle 4), Sturmharpyie (Welle 9), Furie (Wellen 13 und 15).
// Sie hat dieselben Gelenke wie die bisherige Harpyie in `creeps.ts`, darum fliegt sie mit demselben Flügelschlag. Im Spiel steht sie noch nicht.
import * as THREE from 'three';
import { Build, G } from './creeps.ts';
import type { Draw } from './creeps.ts';
import { fine, more } from './models.ts';
import type { Mat } from './models.ts';
import { flesh, mirror, tube } from './flesh.ts';
import type { Blob, Flesh, Shape3, Stain, V3 } from './flesh.ts';
import { globe, lids } from './eyes.ts';
import type { Eye } from './eyes.ts';
import { O, seg, tone, blend, set, hose, models } from './brut.ts';
import type { Add, Entwurf, Tier } from './brut.ts';

/** `quill`: Schwungfedern vom Kiel zur Spitze. `long`: Länge der Schwingen. `point`: 0 runde, 1 spitze Schwungfedern. `mess`: wie zerzaust. */
interface Look { fur: number; dark: number; pale: number; skin: number; edge: number; quill: number[]; crest: number[]; beak: number[]; claw: number[]; leg: number; bulk: number; long: number; point: number; mess: number; ruff: number; eye: Partial<Eye> }
const LOOK: Record<Tier, Look> = {
  1: { fur: 0xa452cc, dark: 0x5a2888, pale: 0xdcb8ea, skin: 0xe0aaa8, edge: 0xd49af0, quill: [0xb478d8, 0x7a38b0, 0x4a1f78], crest: [0x8a2ec0, 0xd04aa8, 0xff7ab0], beak: [0xe8a020, 0x4a2a18], claw: [0x4a3020, 0x2a1c18, 0x6a5440], leg: 0xd89a30, bulk: 0.9, long: 0.88, point: 0.1, mess: 1, ruff: 0.085, eye: { iris: 0xf0b020, white: 0xd8c090, wide: 0.86, pupil: 0.44, glow: 0, up: 0.62, low: 0.46, mood: 0.3 } },
  2: { fur: 0x8a36c4, dark: 0x3c1a70, pale: 0xc49ae0, skin: 0xcc8c98, edge: 0xc88af4, quill: [0x9a5ad0, 0x5a2a9c, 0x281258], crest: [0x5a1ea0, 0xc8389c, 0xff5aa0], beak: [0xd88818, 0x2a1814], claw: [0x3a2620, 0x1c1418, 0x5a4a48], leg: 0xc88828, bulk: 1.02, long: 1.1, point: 0.8, mess: 0.35, ruff: 0.11, eye: { iris: 0xffa012, white: 0xc09a68, wide: 0.82, pupil: 0.38, glow: 1, up: 0.54, low: 0.4, mood: 0.5 } },
  3: { fur: 0x4e1c84, dark: 0x1c0c3a, pale: 0x8a52b4, skin: 0x9a5c80, edge: 0x9a50d8, quill: [0x66589a, 0x382e60, 0x1e1838], crest: [0x2a0c50, 0xa01c78, 0xff3a7a], beak: [0xa87038, 0x180e12], claw: [0x5a4a3c, 0xa08c6c, 0xc8b490], leg: 0x6a4a58, bulk: 1.16, long: 1.18, point: 1, mess: 0.1, ruff: 0.135, eye: { iris: 0xff8a14, white: 0x8a4a38, wide: 0.84, pupil: 0.36, glow: 3, up: 0.5, low: 0.36, mood: 0.66 } },
};
const BONE = [0x8a765a, 0xbcaa88, 0xd4c6a6];

// ---------- Rechnen ----------
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], go = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rgb = (c: number): V3 => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; }, mix3 = (l: V3[], t: number): V3 => { const x = Math.min(0.9999, Math.max(0, t)) * (l.length - 1), i = Math.floor(x); return l.length < 2 ? l[0] : go(l[i], go(l[i + 1], l[i], -1), x - i); };
/** Weiche Kurve durch Stützwerte [Ort, Wert]. */
const curve = (l: [number, number][]) => (z: number) => { let i = 0; while (i < l.length - 2 && z > l[i + 1][0]) i++; const s = (a: number) => (a <= 0 ? (l[1][1] - l[0][1]) / (l[1][0] - l[0][0]) : a >= l.length - 1 ? (l[a][1] - l[a - 1][1]) / (l[a][0] - l[a - 1][0]) : (l[a + 1][1] - l[a - 1][1]) / (l[a + 1][0] - l[a - 1][0])), [a, A] = l[i], [b, B] = l[i + 1], h = b - a, t = Math.min(1, Math.max(0, (z - a) / h)), u = 1 - t; return A * u * u * (1 + 2 * t) + s(i) * h * t * u * u + B * t * t * (3 - 2 * t) - s(i + 1) * h * t * t * u; };
const chance = (seed: number) => { let s = seed * 7919 + 3; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

// ---------- Federn ----------
/** Sammelt viele Federn in einem Netz. */
class Down {
  P: number[] = []; M: number[] = []; T: number[] = []; U: number[] = []; I: number[] = [];
  put(p: V3, n: V3, c: V3, u: number, v: number) { this.P.push(...p); this.M.push(...n); this.T.push(...c); this.U.push(u, v); return this.P.length / 3 - 1; }
  geo() { const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(this.M, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); f.setAttribute('tint', new THREE.Float32BufferAttribute(this.T, 3)); f.setIndex(this.I); return f; }
}
/** Eine grosse Feder mit Kiel und zwei Fahnen. `bend` krümmt sie nach oben, `sweep` zur Seite, `roll` kippt sie um den Kiel, damit sie wie eine Schindel auf der nächsten liegt. */
interface Quill { at: V3; dir: V3; up?: V3; len: number; w: number; c: V3[]; back?: V3; point?: number; bend?: number; sweep?: number; roll?: number; slot?: number; one?: boolean; seed?: number; rows?: number; shaft?: number }
function quill(D: Down, o: Quill) {
  const m = o.rows ?? [3, 4, 7, 11][fine.q], K = [1, 1, o.one ? 1 : 2, 2][fine.q], up = o.up ?? [0, 1, 0], d = unit(o.dir), r0 = unit(cross(d, up)), n0 = cross(r0, d), a = o.roll ?? 0, r = go(go(O, r0, Math.cos(a)), n0, Math.sin(a)), n = go(go(O, n0, Math.cos(a)), r0, -Math.sin(a)), pt = o.point ?? 0, rn = chance(o.seed ?? 1), bend = o.bend ?? 0, sweep = o.sweep ?? 0, e0 = 0.78 - pt * 0.38;
  for (const side of o.one ? [1] : [1, -1]) {
    const cols: number[][] = []; for (let j = 0; j <= m; j++) {
      const t = 1 - (1 - j / m) ** 1.35, end = Math.max(0, (t - e0) / (1 - e0)), b = o.w * 0.5 * (0.3 + 0.7 * Math.min(1, t / 0.22)) * (pt > 0.5 ? (1 - end) ** 0.85 : Math.sqrt(Math.max(0, 1 - end * end))) + o.w * 0.012, c = go(go(go(o.at, d, o.len * t), n, bend * o.len * t * t), r, sweep * o.len * t * t), col = mix3(o.c, t), row: number[] = [];
      for (let i = -K; i <= K; i++) { const e = i / K, s = Math.sign(e) * Math.abs(e) ** (K > 1 ? 1.6 : 1), rag = Math.abs(i) === K && j > 1 && j < m && fine.q > 1 && rn() > 0.72 ? 0.8 : 1, w = b * (s < 0 ? 1.12 : 0.88) * (o.slot && s > 0 ? 1 - o.slot * Math.min(1, Math.max(0, (t - 0.4) / 0.15)) : 1) * rag, p = go(go(c, r, s * w), n, -s * s * o.w * 0.1 + (i ? 0 : o.w * 0.03)), q = unit(go(go(n, r, s * 0.5), d, -2 * bend * t)), k = (i ? (Math.abs(i) === K ? 0.84 : 1.02) : (o.shaft ?? 1.3)) * (0.78 + 0.26 * t), base: V3 = side < 0 && o.back ? go(col, go(o.back, col, -1), 0.6) : col; row.push(D.put(p, side > 0 ? q : [-q[0], -q[1], -q[2]], [base[0] * k, base[1] * k, base[2] * k], 0.5 + e / 2, t * 2)); }
      cols.push(row);
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < 2 * K; i++) { const a0 = cols[j][i], a1 = cols[j][i + 1], b0 = cols[j + 1][i], b1 = cols[j + 1][i + 1]; if (side > 0) D.I.push(a0, a1, b0, a1, b1, b0); else D.I.push(a0, b0, a1, a1, b0, b1); }
  }
}
/** Kleingefieder auf einer Haut: `n` Federn im Strich `dir`. Länge 0 lässt die Stelle frei. `pair` spiegelt links und rechts. */
interface Coat { n: number; dir: V3 | ((p: V3, n: V3) => V3); len: number | ((p: V3, n: V3) => number); w: number; lift?: number; seed?: number; pair?: boolean; tip?: number; mess?: number }
/** Die Federn sitzen gleichmässig auf dem Netz und nehmen seine Farbe an. Sie liegen an wie Schindeln, darum genügt ihre Aussenseite. */
function coat(g: THREE.BufferGeometry, o: Coat): THREE.BufferGeometry {
  const rn = chance(o.seed ?? 5), A = g.attributes.position, B = g.attributes.normal, C = g.attributes.tint, X = g.index!, sum: number[] = [], N = Math.round((o.n / (o.pair ? 2 : 1)) * [0.32, 0.45, 0.62, 1.05][fine.q]), wide = o.w * [1.85, 1.48, 1.25, 0.97][fine.q];
  type At = THREE.BufferAttribute | THREE.InterleavedBufferAttribute; const at = (a: At, i: number): V3 => [a.getX(i), a.getY(i), a.getZ(i)], len = (p: V3, n: V3) => (typeof o.len === 'number' ? o.len : o.len(p, n));
  let all = 0; for (let i = 0; i < X.count; i += 3) { const a = at(A, X.getX(i)), b = at(A, X.getX(i + 1)), c = at(A, X.getX(i + 2)), m: V3 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]; all += (o.pair && m[2] < 0) || len(m, at(B, X.getX(i))) <= 0 ? 0 : Math.hypot(...cross(go(b, a, -1), go(c, a, -1))); sum.push(all); }
  const pick = (): [V3, V3, V3] => { const v = rn() * all; let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < v) lo = m + 1; else hi = m; } let a = rn(), b = rn(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const mix = (q: At): V3 => go(go(go(O, at(q, X.getX(lo * 3)), 1 - a - b), at(q, X.getX(lo * 3 + 1)), a), at(q, X.getX(lo * 3 + 2)), b); return [mix(A), unit(mix(B)), mix(C)]; };
  const m = [1, 2, 3, 4][fine.q], K = fine.q ? 1 : 0, D = new Down(), done: V3[] = [], tip = o.tip ?? 1.22, lift = o.lift ?? 0.2;
  for (let i = 0; i < N && all > 0; i++) {
    let best = pick(), room = -1; for (let q = 0; q < 5; q++) { const c = q ? pick() : best; let d = 9; for (const e of done) d = Math.min(d, (e[0] - c[0][0]) ** 2 + (e[1] - c[0][1]) ** 2 + (e[2] - c[0][2]) ** 2); if (d > room) { room = d; best = c; } }      // aus fünf Plätzen den freisten nehmen
    const [p, n, c] = best, L = len(p, n) * (0.88 + rn() * 0.24), w = wide * (0.92 + rn() * 0.2), v = 0.93 + rn() * 0.14, spin = (rn() - 0.5) * (0.2 + (o.mess ?? 0) * 0.9), up = lift * (1 + (rn() - 0.3) * (o.mess ?? 0) * 2.2); done.push(p); if (L <= 0) continue;
    const d0 = typeof o.dir === 'function' ? o.dir(p, n) : o.dir, flat = unit(go(d0, n, -dot(d0, n))), side = cross(flat, n), d = unit(go(go(flat, n, up), side, spin)), r = unit(cross(d, n)), nn = cross(r, d), root = go(p, n, -w * 0.12);
    for (const z of o.pair ? [1, -1] : [1]) { const rows: number[][] = []; for (let j = 0; j <= m; j++) { const t = 1 - (1 - j / m) ** 1.5, b = w * 0.5 * (0.62 + 0.38 * Math.min(1, t * 2.5)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.45) / 0.55) ** 2)) + w * 0.01, f0 = go(go(root, d, L * t), nn, -L * up * 0.75 * t * t), row: number[] = []; for (let h = -1; h <= 1; h += K ? 1 : 2) { const f = go(go(f0, r, h * b), nn, h ? 0 : w * 0.13 * (1 - t * 0.5)), q = unit(go(go(n, d, 0.18), r, h * 0.42)), k = (0.66 + (tip - 0.66) * t ** 1.3) * v * (h ? 0.95 : 1.06); row.push(D.put([f[0], f[1], f[2] * z], [q[0], q[1], q[2] * z], [c[0] * k, c[1] * k, c[2] * k], 0.5 + h / 2, t)); } rows.push(row); }
      for (let j = 0; j < m; j++) for (let h = 0; h < rows[j].length - 1; h++) { const a0 = rows[j][h], a1 = rows[j][h + 1], b0 = rows[j + 1][h], b1 = rows[j + 1][h + 1]; if (z > 0) D.I.push(a0, a1, b0, a1, b1, b0); else D.I.push(a0, b0, a1, a1, b0, b1); } }
  }
  return D.geo();
}
/** Formt einen Körperteil viermal so gross und verkleinert ihn dann: So stimmen Poren und Schatten auch an dünnen Teilen. */
const Z = 4, big = (v: V3): V3 => [v[0] * Z, v[1] * Z, v[2] * Z];
function form(o: Shape3): { geo: THREE.BufferGeometry; hit: Flesh['hit'] } { const f = flesh({ ...o, from: big(o.from ?? O), far: (o.far ?? 0.5) * Z, blobs: o.blobs.map(b => ({ ...b, at: big(b.at), r: big(b.r), k: (b.k ?? 0.03) * Z })), paint: (o.paint ?? []).map(q => ({ ...q, at: big(q.at), r: q.r * Z })) }); f.geo.scale(1 / Z, 1 / Z, 1 / Z); return { geo: f.geo, hit: t => { const { p, n } = f.hit(big(t)); return { p: [p[0] / Z, p[1] / Z, p[2] / Z], n }; } }; }
/** Teilt ein Netz in zwei: Dreiecke, für die `is` gilt, und den Rest. Die Ecken bleiben dieselben, darum gibt es keine Naht. */
function split(g: THREE.BufferGeometry, is: (p: V3) => boolean) { const X = g.index!, A = g.attributes.position, yes: number[] = [], no: number[] = []; for (let i = 0; i < X.count; i += 3) { const v = [X.getX(i), X.getX(i + 1), X.getX(i + 2)], m: V3 = [0, 0, 0]; for (const q of v) { m[0] += A.getX(q) / 3; m[1] += A.getY(q) / 3; m[2] += Math.abs(A.getZ(q)) / 3; } (is(m) ? yes : no).push(...v); } return [yes, no].map(l => { const q = g.clone(); q.setIndex(l); return q; }); }

// ---------- Kopf ----------
/** Kopf in Kopfradien um seine Mitte. Der Schnabel ist aus demselben Stück wie das Gesicht. */
const HEAD: V3 = [0.115, 0.775, 0], R = 0.152, EYE: V3 = [0.56, 0.17, 0.365], EYES = 0.25;
function skull(t: Tier, o: Look): Shape3 {
  const brow = [0.85, 1.1, 1.3][t - 1], B: Blob[] = [
    { at: [-0.14, 0.2, 0], r: [0.72, 0.66, 0.6], one: true }, { at: [0.16, -0.22, 0], r: [0.5, 0.5, 0.42], k: 0.3, one: true }, { at: [-0.18, -0.75, 0], r: [0.4, 0.62, 0.38], k: 0.3, one: true },
    // Wangenknochen, eingefallene Backen, schmales Kinn
    { at: [0.42, -0.12, 0.38], r: [0.27, 0.12, 0.13], k: 0.16, ry: 0.5, rz: -0.12 }, { at: [0.5, -0.42, 0.42], r: [0.24, 0.2, 0.13], k: 0.14, cut: true, ry: 0.4 }, { at: [0.55, -0.52, 0], r: [0.34, 0.13, 0.17], k: 0.18, one: true },
    // Schnabel: breite Wurzel zwischen den Augen, hoher First
    { at: [0.72, 0.1, 0], r: [0.42, 0.24, 0.17], k: 0.22, one: true, rz: -0.32 }, { at: [1.02, -0.06, 0], r: [0.34, 0.2, 0.155], k: 0.14, one: true, rz: -0.38 }, { at: [1.2, -0.17, 0], r: [0.17, 0.15, 0.112], k: 0.12, one: true, rz: -0.6 },
    { at: [0.95, -0.43, 0], r: [0.3, 0.085, 0.115], k: 0.08, one: true, rz: 0.04 },
    // Maulspalt: vorn gerade, hinten zieht er unter die Wange
    { at: [1.02, -0.315, 0], r: [0.4, 0.03 + t * 0.006, 0.5], k: 0.03, cut: true, one: true, rz: 0.05 }, { at: [0.64, -0.32, 0.26], r: [0.2, 0.026, 0.14], k: 0.03, cut: true, rz: 0.1 }, { at: [1.06, 0.06, 0.15], r: [0.075, 0.035, 0.05], k: 0.03, cut: true, rz: -0.35 },
    // Brauen und Augenhöhlen
    { at: [0.52, 0.44, 0.31], r: [0.31 * brow, 0.1 * brow, 0.2], k: 0.12, rx: -0.3, ry: 0.42, rz: -0.3 }, { at: [0.84, 0.16, 0.5], r: [0.28, 0.21, 0.2], k: 0.12, cut: true },
    ...(t > 1 ? [0, 1].map((i): Blob => ({ at: [0.8 + i * 0.12, 0.33 - i * 0.07, 0.12], r: [0.022, 0.1, 0.1], k: 0.04, cut: true, rz: 0.3 })) : []),
  ];
  const horn = o.beak[0], tip = o.beak[1], P: Stain[] = [
    { at: [0.62, -0.1, 0.3], r: 0.4, c: o.skin, a: 1 }, { at: [0.6, -0.45, 0], r: 0.4, c: o.skin, a: 1, one: true }, { at: [0.8, 0.12, 0], r: 0.32, c: o.skin, a: 1, one: true }, { at: [0.1, 0.8, 0], r: 0.55, c: o.dark, a: 0.7, one: true }, { at: [-0.05, -0.25, 0.5], r: 0.28, c: o.pale, a: 0.7 }, { at: [0.52, 0.5, 0.3], r: 0.2, c: o.dark, a: 0.75 },
    { at: [0.62, 0.16, 0.34], r: 0.26, c: blend(o.skin, o.dark, 0.72), a: 0.95 }, { at: [0.5, -0.1, 0.46], r: 0.2, c: blend(o.skin, 0xd84a6a, 0.35), a: 0.55 },
    { at: [1.15, -0.25, 0], r: 0.52, c: o.skin, a: 1, one: true }, ...[0.82, 0.95, 1.08, 1.2].map((x, i): Stain => ({ at: [x, 0.13 - i * 0.075, 0.08], r: 0.21, c: horn, a: [0.55, 0.9, 1, 1][i] })), { at: [1.18, -0.24, 0.1], r: 0.22, c: horn, a: 1 }, { at: [1.08, -0.08, 0], r: 0.26, c: horn, a: 1, one: true }, { at: [1.0, -0.45, 0], r: 0.26, c: horn, a: 0.95, one: true }, { at: [1.4, -0.3, 0], r: 0.2, c: tip, a: 0.9, one: true },
    { at: [0.95, -0.32, 0.1], r: 0.12, c: 0x4a1424, a: 0.75 }, { at: [0.68, -0.33, 0.25], r: 0.09, c: 0x3a1020, a: 0.85 }, { at: [1.06, 0.06, 0.14], r: 0.06, c: 0x1a0a10, a: 0.9 },
  ];
  return { from: [0.42, -0.14, 0], far: 2.4, seg: seg(56, 48), skin: o.fur, rough: 0.005, blobs: B, paint: P };
}
function head(b: Build, t: Tier, o: Look) {
  const H = b.part('head', [0.04, 0.62, 0]), f = flesh(skull(t, o)), at = (p: V3): V3 => [HEAD[0] + p[0] * R, HEAD[1] + p[1] * R, HEAD[2] + p[2] * R], put = (m: Mat, g: THREE.BufferGeometry, p: V3 = O, lit = 1.12) => set(H, m, g, at(p), O, R, lit);
  const [beak, face] = split(f.geo, p => p[0] > 0.98 + Math.abs(p[2]) * 0.3); put('skin2', beak); put('skin1', face);
  // Haken: wächst aus dem First und krümmt sich vor den Unterschnabel
  const hk = [0.86, 1, 1.18][t - 1], horn = o.beak[0], end = o.beak[1]; put('skin2', tube([[1.02, -0.08, 0], [1.2, -0.13, 0], [1.33, -0.22, 0], [1.385, -0.3 - 0.06 * hk, 0], [1.37, -0.34 - 0.2 * hk, 0], [1.315, -0.36 - 0.32 * hk, 0]], [0.09, 0.122, 0.112, 0.085, 0.05, 0.006], more(10, 0.6), [horn, horn, blend(horn, end, 0.45), end, end], [1], 1, [6, 9, 14, 22][fine.q]));
  const E: Eye = { iris: 0xf0b020, white: 0xd0b080, shape: 'round', lid: blend(o.skin, o.dark, 0.55), rim: 0x2a1020, lash: 0x0c060e, turn: 0.52, tilt: 0.2, span: 0.98, fat: 1.05, ...o.eye };
  for (const s of [1, -1]) { const p: V3 = [EYE[0], EYE[1], EYE[2] * s]; put('eye', globe(EYES, E, s), p); put('skin1', lids(EYES, E, s, q => { const n = f.near([q[0] + p[0], q[1] + p[1], q[2] + p[2]]); return { ...n, p: [n.p[0] - p[0], n.p[1] - p[1], n.p[2] - p[2]] }; }), p); }
  // Kleingefieder: rahmt das Gesicht, lässt es aber frei
  const clear = (p: V3) => Math.hypot(p[0] - EYE[0] - 0.1, (p[1] - EYE[1]) * 1.05, Math.abs(p[2]) - EYE[2]);
  put('skin0', coat(f.geo, { n: 290, pair: true, dir: p => [-1, p[1] > 0.3 ? 0.1 : -0.55, p[2] * 0.6], w: 0.17, lift: 0.14, seed: 5, mess: o.mess * 0.6, len: p => (p[0] > (p[1] > 0.3 ? 0.8 : 0.3) || clear(p) < (p[1] > 0.3 ? 0.33 : 0.42) ? 0 : p[0] > 0.5 ? 0.13 : p[0] > 0.2 ? 0.22 : 0.36) }));
  // Nacken: lange Federn fallen vom Kopf über den Kragen, darum sieht man nie einen nackten Hals
  put('skin0', coat(f.geo, { n: 84, pair: true, dir: p => [-0.35, -1, p[2] * 0.7], w: 0.24, lift: 0.3, seed: 8, mess: o.mess * 0.5, len: p => (p[1] > -0.25 || p[0] > 0.12 ? 0 : 0.62 + t * 0.06) }));
  // Backenfedern: ein Fächer hinter der Wange, der das Gesicht schmal macht
  put('skin0', coat(f.geo, { n: 74, pair: true, dir: p => [-0.8, -0.35 + p[1] * 0.6, p[2] * 1.8], w: 0.16, lift: 0.55, seed: 6, tip: 1.35, mess: o.mess * 0.5, len: p => (p[0] > 0.3 || p[0] < -0.12 || p[1] > 0.42 || p[1] < -0.6 ? 0 : 0.36 + t * 0.05) }));
  const D = new Down(), dk = rgb(o.dark), rn = chance(17 + t), crest = o.crest.map(rgb);
  // Brauenfedern: steife Federn auf dem Brauenbogen, nach hinten aussen
  const nb = [5, 6, 7][t - 1]; for (let i = 0; i < nb; i++) { const u = i / (nb - 1), q = f.hit([0.84 - u * 0.5, 0.36 + u * 0.26, 0.15 + u * 0.4]), l = (0.34 + 0.3 * Math.sin(Math.PI * (0.25 + u * 0.55))) * [0.85, 1.1, 1.35][t - 1]; for (const s of [1, -1]) quill(D, { at: [q.p[0] - q.n[0] * 0.04, q.p[1] - q.n[1] * 0.04 + 0.05, (q.p[2] - q.n[2] * 0.04) * s], dir: [-0.5, 0.5 + u * 0.1, (0.72 + u * 0.1) * s], up: [1, 0.6, 0.1 * s], len: l, w: 0.17, c: [dk, dk, rgb(blend(o.dark, o.edge, 0.5))], point: 0.9, bend: 0.08, seed: i, rows: [2, 3, 5, 8][fine.q] }); }
  // Kamm: von der Stirn bis in den Nacken, in der Mitte am längsten
  const nc = [6, 10, 14][t - 1], cl = [0.55, 0.95, 1.4][t - 1]; for (let i = 0; i < nc; i++) { const u = i / (nc - 1), a = 1.05 + u * 1.45, w = ((i % 3) - 1) * 0.15, q = f.hit([0.42 + Math.cos(a) * 1.2 - 0.35, Math.sin(a) * 1.2, w]), l = cl * (0.5 + 0.6 * Math.sin(Math.PI * (0.18 + u * 0.62))) * (1 - o.mess * 0.45 * rn()); quill(D, { at: go(q.p, q.n, -0.06), dir: [q.n[0] * 0.4 - 0.95, q.n[1] * 0.5 + 0.2 - u * 0.12, w * 0.9 + (rn() - 0.5) * o.mess * 0.7], up: [0.7, 0.7, w * 2], len: l, w: 0.23 + t * 0.012, c: crest, point: t > 1 ? 0.85 : 0.3, bend: t === 1 ? -0.1 : 0.2, roll: (i % 2 ? 1 : -1) * 0.75, seed: 30 + i, rows: [3, 4, 7, 11][fine.q] }); }
  put('skin1', D.geo());
  if (t === 2) for (const s of [1, -1]) { const q = f.hit([-0.32, 0.4, 0.7 * s]), P = (x: number, y: number, z: number): V3 => [q.p[0] + x, q.p[1] + y, q.p[2] + (z + 0.09) * s]; for (let i = 0; i < 2; i++) put('skin1', tube([P(0, 0, -0.02), P(-0.16, -0.02 - i * 0.1, 0.1), P(-0.42, -0.18 - i * 0.16, 0.14), P(-0.6, -0.44 - i * 0.14, 0.1)], [0.05, 0.055, 0.05, 0.035], more(6, 0.5), [0xb83048, 0xd84a58, 0x8a2038], [1], 0.22, [4, 6, 10, 16][fine.q])); put('skin', tube([P(0.02, -0.1, 0.03), P(0, 0, 0.06), P(-0.02, 0.1, 0.03)], [0.035, 0.05, 0.035], more(7, 0.5), BONE, [1], 1, 6)); }
}

// ---------- Flügel ----------
/** Umriss von oben, je nach Abstand `z` von der Mitte: Vorderkante, Tiefe und halbe Dicke des Arms. Das Handgelenk liegt bei 0.46, dort knickt der Flügel. */
const WRIST = 0.46, WY = 0.57, lead = curve([[0, 0.0], [0.1, 0.035], [0.24, 0.03], [0.4, 0.075], [0.47, 0.08], [0.6, 0.045], [0.76, -0.035]]), deep = curve([[0, 0.16], [0.1, 0.18], [0.24, 0.15], [0.46, 0.14], [0.6, 0.1], [0.76, 0.045]]), thick = curve([[0, 0.05], [0.1, 0.052], [0.24, 0.04], [0.42, 0.038], [0.47, 0.038], [0.6, 0.024], [0.76, 0.012]]);
/** Arm als flacher Schlauch: vorn dick wie Knochen und Muskel, hinten dünn. Die Enden sind um das Gelenk herum rund, darum öffnet sich beim Schlag keine Naht. */
function sleeve(z0: number, z1: number, o: Look, W: number): THREE.BufferGeometry {
  const n = [8, 12, 18, 28][fine.q], m = [5, 8, 12, 20][fine.q], P: number[] = [], T: number[] = [], U: number[] = [], I: number[] = [], top = rgb(o.fur), low = rgb(o.pale), dk = rgb(o.dark), rows: [number, number][] = []; const h0 = thick(z0), h1 = thick(z1);
  for (const a of [0.02, 0.4, 0.75]) rows.push([z0 - h0 * Math.sqrt(1 - a * a), a]); for (let j = 0; j <= m; j++) rows.push([z0 + ((z1 - z0) * j) / m, 1]); for (const a of [0.75, 0.4, 0.02]) rows.push([z1 + h1 * Math.sqrt(1 - a * a), a]);
  rows.forEach(([z, a], j) => { const q = Math.min(z1, Math.max(z0, z)), c = deep(q), h = thick(q) * a * W, L = lead(q) - c * 0.3 * (1 - a), C = c * (0.4 + 0.6 * a); for (let i = 0; i <= n; i++) { const f = Math.PI + (i / n) * Math.PI * 2, x = (1 - Math.cos(f)) / 2, y = Math.sin(f) * h * (1 - 0.62 * x); P.push(L - C * x, WY + y, z); const up = Math.sin(f), k = 1; const col = up > 0 ? go(top, go(dk, top, -1), 0.5 * (1 - x) * (1 - x)) : go(low, go(top, low, -1), 0.25 + 0.5 * (1 - x) ** 3); T.push(col[0] * k, col[1] * k, col[2] * k); U.push(i / n, j / m); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('tint', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function wings(b: Build, t: Tier, o: Look) {
  const W = 0.8 + o.bulk * 0.2, rn = chance(40 + t), half: [string, Mat, THREE.BufferGeometry][] = [], add = (z: number, m: Mat, g: THREE.BufferGeometry) => half.push([z < 1 ? 'wing' : 'tip', m, g]);
  /** Winkel einer Feder zur Flugrichtung: innen gerade nach hinten, aussen zur Seite gefächert. Dazu ihre Länge. */
  const fan = curve([[0.05, -0.1], [0.2, 0.06], [0.46, 0.18], [0.56, 0.52], [0.66, 0.94], [0.76, 1.34]]), size = curve([[0.05, 0.25], [0.2, 0.3], [0.46, 0.35], [0.56, 0.47], [0.68, 0.56], [0.76, 0.52]]), long = (z: number) => size(z) * (z > WRIST ? 1 + (o.long - 1) * Math.min(1, 0.45 + (z - WRIST) / 0.15) : 1 + (o.long - 1) * 0.45);
  const Q = o.quill.map(rgb), under = rgb(blend(o.quill[0], o.pale, t === 3 ? 0.25 : 0.55)), edge = rgb(o.edge), fur = rgb(o.fur), dark = rgb(o.dark), pale = rgb(o.pale);
  for (const out of [0, 1]) {
    const arm = sleeve(out ? WRIST : 0.02, out ? 0.755 : WRIST, o, W), big0 = new Down(), top = new Down(), low = new Down(), n = out ? 11 : 11, a = out ? 0.448 : 0.075, e = out ? 0.76 : 0.474; add(out, 'skin0', arm);
    // Schwungfedern: Jede liegt schräg auf der nächsten. Am Handgelenk haben beide Teile eine eigene, darum bleibt dort keine Lücke
    for (let i = 0; i < n; i++) { const u = i / (n - 1), z = a + (e - a) * u, f = fan(z) + (rn() - 0.5) * 0.09 * o.mess, l = long(z) * (1 - o.mess * 0.16 * rn()), hand = Math.max(0, (z - 0.52) / 0.24); quill(big0, { at: [lead(z) - deep(z) * 0.5, WY - 0.006 - i * 0.0004, z], dir: [-Math.cos(f), 0, Math.sin(f)], len: l, w: (out ? 0.092 - hand * 0.004 : 0.078) * (1 + (o.long - 1) * 0.3), c: [Q[0], Q[0], Q[1], Q[1], Q[2]], back: under, point: out ? o.point : o.point * 0.45, bend: -0.1 + hand * (0.16 + 0.05 * t), sweep: hand * 0.1, roll: 0.13, slot: out ? hand * 0.22 : 0, seed: i + out * 20, shaft: t === 3 ? 1.45 : 1.4 }); }
    const rowing = big0.geo(); if (t === 3) { const uv = rowing.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.31, 0.42); } add(out, t === 3 ? 'metal' : 'skin1', rowing);
    // Zwei Reihen Deckfedern oben, eine unten. Ihre hellen Spitzen zeichnen Bänder über den Flügel
    for (const [D, up, rows] of [[top, 1, 2], [low, -1, 1]] as [Down, number, number][]) for (let k = 0; k < rows; k++) { const m = Math.round([[8, 11, 14, 17], [9, 12, 16, 20]][k][fine.q]), kl = [0.5, 0.3][k]; for (let i = 0; i < m; i++) { const z = a + (e - 0.01 - a) * (i / (m - 1)), f = fan(z) * 0.94 + (rn() - 0.5) * 0.12 * o.mess; quill(D, { at: [lead(z) - deep(z) * (0.5 - k * 0.08), WY + up * (0.007 + k * 0.007), z], dir: [-Math.cos(f), up * -0.02, Math.sin(f)], up: [0, up, 0], len: long(z) * kl * (1 - o.mess * 0.15 * rn()), w: [0.056, 0.05][k] * [1.5, 1.2, 1, 0.9][fine.q], c: up > 0 ? (k ? [dark, fur, fur, edge] : [dark, blend3(fur, Q[1], 0.35), fur, edge]) : [pale, pale, blend3(pale, fur, 0.4)], one: true, bend: -0.07, roll: up * 0.12, point: o.point * 0.35, seed: 50 + i, shaft: 1.12, rows: [2, 3, 5, 8][fine.q] }); } }
    add(out, 'skin0', top.geo()); add(out, 'skin0', low.geo());
    // Kleine Deckfedern auf dem Arm
    add(out, 'skin0', coat(arm, { n: out ? 120 : 190, dir: (p, n0) => { const f = fan(p[2]), k = Math.max(0, n0[0]); return [-Math.cos(f), n0[1] * k, Math.sin(f) + k * 1.6]; }, w: 0.036, lift: 0.2, seed: 60 + out, tip: 1.3, mess: o.mess * 0.5, len: p => (p[0] < lead(p[2]) - deep(p[2]) * 0.86 ? 0 : 0.058 + 0.012 * o.ruff * 10) }));
    if (!out) continue;
    // Daumenfittich, bei den Stärkeren eine Kralle am Handgelenk
    const thumb = new Down(); for (let i = 0; i < 3; i++) quill(thumb, { at: [lead(0.485) - 0.022 - i * 0.012, WY + 0.02 + i * 0.003, 0.475 + i * 0.006], dir: [-0.36 - i * 0.14, 0.05, 1], len: (0.17 - i * 0.03) * o.long, w: 0.042, c: [Q[0], Q[1], Q[2]], point: 0.5, bend: 0.05, roll: 0.2, seed: 90 + i, rows: [2, 3, 5, 8][fine.q] }); add(1, 'skin1', thumb.geo());
    if (t > 1) { const k = t === 3 ? 1.02 : 0.75, x = lead(0.47) - 0.02; for (let i = 0; i < t - 1; i++) half.push(['tip', 'skin', tube([[x - 0.022, WY + 0.002, 0.462 + i * 0.045], [x + 0.045 * k, WY + 0.024, 0.476 + i * 0.05], [x + 0.08 * k, WY + 0.012, 0.49 + i * 0.054], [x + 0.095 * k, WY - 0.022 * k, 0.5 + i * 0.055]], [0.015, 0.0135, 0.008, 0.0015], more(7, 0.5), o.claw, [1], 1, [4, 6, 10, 15][fine.q])]); }
  }
  // Bänder um den Unterarm, mit losen Enden und Knöchelchen
  if (t === 2) { const z = 0.31, x0 = lead(z), c = deep(z), loop = (k: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => { const f = (i / 12) * Math.PI * 2, x = (1 - Math.cos(f)) / 2; return [x0 + 0.012 - (c * 0.62 + 0.014) * x, WY + Math.sin(f) * (thick(z) * W * (1 - 0.35 * x) + 0.013), z + k]; }); for (const k of [-0.013, 0.005]) half.push(['wing', 'skin1', tube(loop(k), [0.009], more(5, 0.4), [0xa02a40, 0xc03c4c, 0x8a2038], [1], 1, [12, 16, 24, 36][fine.q])]);
    for (let i = 0; i < 2; i++) half.push(['wing', 'skin1', tube([[x0 - 0.03, WY + 0.05, z], [x0 - 0.1, WY + 0.066, z + 0.01 + i * 0.03], [x0 - 0.2, WY + 0.045, z + i * 0.05], [x0 - 0.29, WY + 0.05, z - 0.01 + i * 0.075]], [0.012, 0.014, 0.014, 0.009], more(6, 0.4), [0xd84a58, 0xb83048, 0x7a1c34], [1], 0.2, [4, 7, 12, 18][fine.q])]); half.push(['wing', 'skin', tube([[x0 - 0.028, WY + 0.052, z - 0.034], [x0 - 0.03, WY + 0.056, z - 0.003], [x0 - 0.028, WY + 0.052, z + 0.028]], [0.012, 0.007, 0.012], more(7, 0.5), BONE, [1], 1, 6)]); }
  for (const s of [1, -1]) { const n = s > 0 ? 'R' : 'L', N: Record<string, Add> = { wing: b.part('wing' + n, [-0.03, 0.55, s * 0.1]), tip: b.part('tip' + n, [-0.05, 0.57, s * 0.46], 'wing' + n) }; for (const [k, m, g] of half) set(N[k], m, s > 0 ? g : mirror(g)); }
}
const blend3 = (a: V3, b: V3, k: number): V3 => go(a, go(b, a, -1), k);

// ---------- Beine ----------
/** Befiederter Schenkel, geschuppter Lauf, vier Greifzehen. Das Gelenk sitzt oben im Rumpf. */
function legs(b: Build, t: Tier, o: Look) {
  const w = [0.88, 1.04, 1.24][t - 1], z = 0.09, half: [Mat, THREE.BufferGeometry][] = [], n = [3, 5, 8, 13][fine.q], S = (pts: V3[], rad: number[], c: number[], m = 7, k = n) => tube(pts, rad, more(m, 0.6), c, [1], 1, k);
  const thigh = form({ from: [-0.03, 0.22, z], far: 0.25, seg: seg(16, 18), skin: o.fur, rough: 0.005, blobs: [{ at: [-0.035, 0.265, z - 0.012], r: [0.066 * w, 0.075, 0.05 * w], one: true }, { at: [-0.015, 0.19, z], r: [0.043 * w, 0.065, 0.036 * w], k: 0.04, one: true }, { at: [-0.012, 0.135, z], r: [0.024 * w, 0.03, 0.022 * w], k: 0.03, one: true }], paint: [{ at: [0.03, 0.2, z], r: 0.07, c: o.pale, a: 0.7, one: true }] });
  half.push(['skin0', thigh.geo], ['skin0', coat(thigh.geo, { n: 85, dir: [-0.3, -1, 0], w: 0.034, lift: 0.22, seed: 11, tip: 1.28, mess: o.mess * 0.5, len: p => (p[1] < 0.14 ? 0 : p[0] < -0.03 ? 0.085 : 0.062) })]);
  // Lauf mit Schuppenringen
  const k = [3, 7, 11, 11][fine.q], shin: V3[] = [[-0.012, 0.15, z], [-0.022, 0.1, z], [-0.028, 0.045, z]], ring = Array.from({ length: k * 2 + 1 }, (_, i) => (i % 2 ? 0.0225 : 0.0185) * w * (fine.q ? 1 : 1.05)), lc = Array.from({ length: k * 2 + 1 }, (_, i) => tone(o.leg, i % 2 ? 1.08 : 0.6)); half.push(['skin1', tube(shin, ring, more(8, 0.5), lc, [1], 1, fine.q ? k * (fine.q > 2 ? 6 : fine.q > 1 ? 4 : 2) : 3)]);
  half.push(['skin1', S([[-0.045, 0.045, z], [-0.028, 0.05, z], [-0.005, 0.044, z]], [0.012 * w, 0.024 * w, 0.014 * w], [tone(o.leg, 0.8), o.leg], 8)]);
  const claw = (p: V3, d: V3, l: number) => half.push(['skin', S([go(p, d, -0.008), [p[0] + d[0] * l * 0.55, p[1] + 0.004, p[2] + d[2] * l * 0.55], [p[0] + d[0] * l * 0.95, p[1] - l * 0.3, p[2] + d[2] * l * 0.95], [p[0] + d[0] * l * 0.92, p[1] - l * 0.75, p[2] + d[2] * l * 0.92]], [0.0105 * w, 0.0105 * w, 0.0065 * w, 0.001], o.claw, 6)]);
  for (const q of [-1, 0, 1, 2]) { const back = q === 2, d: V3 = back ? [-1, 0, 0.12] : unit([1, 0, q * 0.5]), L = (back ? 0.055 : q ? 0.078 : 0.092) * (0.85 + w * 0.15), A: V3 = [-0.028, 0.043, z], P = (u: number, y: number): V3 => [A[0] + d[0] * L * u, y, A[2] + d[2] * L * u]; const kn = fine.q > 1 ? 9 : 3, rad = Array.from({ length: kn }, (_, i) => (0.0145 - 0.0035 * (i / (kn - 1)) + (i % 2 ? 0.002 : 0)) * w); half.push(['skin1', S([P(0, 0.043), P(0.35, 0.052), P(0.72, 0.046), P(1, 0.03)], rad, Array.from({ length: kn }, (_, i) => tone(o.leg, i % 2 ? 1.05 : 0.72)), 7, n + (fine.q > 1 ? 4 : 0))]); claw(P(1, 0.029), d, (0.034 + t * 0.006) * (back ? 1.2 : 1)); }
  if (t === 2) { for (let i = 0; i < 2; i++) half.push(['skin1', S([[0.005, 0.118 - i * 0.017, z], [-0.018, 0.117 - i * 0.017, z + 0.027], [-0.045, 0.114 - i * 0.017, z], [-0.018, 0.116 - i * 0.017, z - 0.027], [0.005, 0.118 - i * 0.017, z]], [0.0085], [0xd84a58, 0xa02a40], 6, n * 2)]); half.push(['skin1', tube([[-0.044, 0.108, z], [-0.075, 0.1, z + 0.012], [-0.115, 0.06, z + 0.006], [-0.15, 0.055, z + 0.02]], [0.009, 0.013, 0.013, 0.008], more(6, 0.4), [0xd84a58, 0x8a2038], [1], 0.2, n + 1)]); }
  if (t === 3) for (let i = 0; i < 2; i++) half.push(['skin', S([[-0.03, 0.125 - i * 0.035, z], [-0.065, 0.13 - i * 0.035, z], [-0.09, 0.115 - i * 0.035, z]], [0.014, 0.009, 0.001], o.claw, 6)]);      // Sporne
  for (const s of [1, -1]) { const K = b.part(s > 0 ? 'legR' : 'legL', [-0.03, 0.24, s * 0.09]); for (const [m, g] of half) set(K, m, s > 0 ? g : mirror(g)); }
}

function draw(t: Tier): Draw {
  const b = new Build(), o = LOOK[t], W = o.bulk, B = b.part('body', [0, 0.5, 0], ''); head(b, t, o);
  // Rumpf: tiefe Vogelbrust mit Kiel, kräftige Schultern, hinten schmal bis zum Schwanz
  const trunk = form({ from: [0, 0.43, 0], far: 0.55, seg: seg(30, 32), skin: o.fur, rough: 0.006, blobs: [{ at: [0.03, 0.455, 0], r: [0.142 * W, 0.15, 0.135 * W], one: true }, { at: [0.085, 0.42, 0], r: [0.09 * W, 0.12, 0.075 * W], k: 0.08, one: true, rz: 0.25 }, { at: [-0.045, 0.335, 0], r: [0.12, 0.115, 0.105 * W], k: 0.09, one: true, rz: 0.4 }, { at: [-0.135, 0.29, 0], r: [0.1, 0.06, 0.066], k: 0.07, one: true, rz: 0.35 }, { at: [-0.03, 0.535, 0.075 * W], r: [0.09, 0.07, 0.07], k: 0.07 }, { at: [0.055, 0.6, 0], r: [0.09, 0.115, 0.09], k: 0.08, one: true, rz: -0.35 }],
    paint: [{ at: [0.19, 0.42, 0], r: 0.17, c: o.pale, a: 0.95, one: true }, { at: [0.1, 0.28, 0], r: 0.14, c: o.pale, a: 0.9, one: true }, { at: [0.17, 0.55, 0], r: 0.1, c: blend(o.pale, o.fur, 0.3), a: 0.8, one: true }, { at: [-0.12, 0.56, 0], r: 0.13, c: o.dark, a: 0.75, one: true }, { at: [-0.17, 0.42, 0], r: 0.12, c: o.dark, a: 0.65, one: true }, { at: [0.05, 0.68, 0], r: 0.1, c: o.dark, a: 0.7, one: true }] });
  set(B, 'skin0', trunk.geo); set(B, 'skin0', coat(trunk.geo, { n: 430, dir: [-0.75, -1, 0], w: 0.045, lift: 0.17, seed: 3, mess: o.mess * 0.4, len: p => (p[1] > 0.6 ? 0 : p[0] < -0.04 ? 0.095 : 0.07) }));
  // Halskragen: vier Lagen langer Federn, die nach aussen stehen
  for (let i = 0; i < 4; i++) set(B, 'skin0', coat(trunk.geo, { n: [46, 60, 72][t - 1], dir: (p, n) => [n[0] * 0.6 - 0.1, -0.75, n[2] * 0.6], w: 0.042, lift: 0.66 - i * 0.12, seed: 70 + i, tip: 1.45 - i * 0.1, mess: o.mess * 0.5, len: p => (p[1] < 0.655 - i * 0.042 || p[1] > 0.712 - i * 0.036 ? 0 : o.ruff * (0.78 + i * 0.1) * (p[0] > 0.07 ? 0.72 : 1)) }));
  // Schwanzfächer: tief im Rumpf verankert, darüber und darunter Deckfedern
  const T = b.part('tail', [-0.16, 0.3, 0]), F = new Down(), C = new Down(), nt = [7, 9, 11][t - 1], rn = chance(80 + t), Q = o.quill.map(rgb), tl = [0.27, 0.36, 0.42][t - 1]; for (let i = 0; i < nt; i++) { const u = (i / (nt - 1)) * 2 - 1, a = u * [0.42, 0.52, 0.62][t - 1] + (rn() - 0.5) * 0.12 * o.mess; quill(F, { at: [-0.13, 0.292 - Math.abs(u) * 0.006 - (i % 2) * 0.003, u * 0.03], dir: [-Math.cos(a), -0.16, Math.sin(a)], len: tl * (t === 1 ? 1 - 0.06 * u * u : 0.86 + 0.18 * u * u) * (1 - o.mess * 0.14 * rn()), w: 0.074, c: [Q[0], Q[1], Q[1], Q[2]], back: rgb(blend(o.quill[0], o.pale, 0.4)), point: o.point * 0.55, bend: 0.1, roll: -u * 0.18, seed: 100 + i, shaft: 1.45 }); }
  for (const up of [1, -1]) for (let i = 0; i < 7; i++) { const u = i / 3 - 1, a = u * 0.5; quill(C, { at: [-0.1, 0.298 + up * 0.012, u * 0.035], dir: [-Math.cos(a), -0.16 + up * 0.04, Math.sin(a)], up: [0, up, 0], len: tl * (0.55 - 0.08 * Math.abs(u)), w: 0.06, c: up > 0 ? [rgb(o.dark), rgb(o.fur), rgb(o.edge)] : [rgb(o.pale), rgb(o.pale), rgb(o.fur)], one: true, bend: -0.05, seed: 120 + i, rows: [2, 3, 5, 8][fine.q] }); }
  const fanned = F.geo(); if (t === 3) { const uv = fanned.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.31, 0.42); } set(T, t === 3 ? 'metal' : 'skin1', fanned); set(T, 'skin0', C.geo());
  // Kette aus Knochen und Zähnen, liegt auf der Brust unter dem Kragen
  if (t > 1) { const line = Array.from({ length: 11 }, (_, i): V3 => { const a = ((i / 10) * 2 - 1) * 1.75, q = trunk.hit([Math.cos(a) * 0.3 + 0.02, 0.52 - Math.cos(a) * 0.1, Math.sin(a) * 0.3]); return go(q.p, q.n, 0.022); }); hose(B, 'skin1', line, [0.006], [0x4a2a20, 0x6a4030], 6); const n = t === 2 ? 7 : 9; for (let i = 0; i < n; i++) { const u = 5 + (i - (n - 1) / 2) * 0.85, j = Math.floor(u), p = go(line[j], go(line[Math.min(10, j + 1)], line[j], -1), u - j), q = trunk.hit([p[0], p[1] - 0.05, p[2]]), l = (0.035 + 0.03 * (1 - Math.abs(i - (n - 1) / 2) / n * 1.6)) * (t === 3 ? 1.2 : 1), e = go(q.p, q.n, 0.026); hose(B, 'skin', [go(p, [0, 1, 0], 0.008), [p[0] + (e[0] - p[0]) * 0.4, p[1] - l * 0.5, p[2]], [e[0] * 0.5 + p[0] * 0.5 + 0.006, p[1] - l, p[2]]], i % 2 ? [0.009, 0.0065, 0.0105] : [0.01, 0.0095, 0.0015], BONE, 7); } }
  legs(b, t, o); wings(b, t, o);
  return { b, h: [0.98, 1.02, 1.08][t - 1], hipY: 0.5, fly: true, gait: G({ bob: 0.1 }) };
}
/** Die neue Harpyie in drei Fassungen. */
export const HARPYIE: Entwurf = { names: ['Nestling', 'Sturmharpyie', 'Furie'], from: [4, 9, 13], grown: [1, 1.1, 1.22], model: models('harpy', draw) };
