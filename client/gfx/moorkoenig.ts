// Entwurf für den neuen Moorkönig, den Endboss der Welle 15: ein ertrunkener Herrscher, der aus dem Moor aufgestanden ist, halb Leiche, halb Sumpf.
// Der Oger ist fett und gerüstet, der Troll bucklig und bewachsen. Der König steht aufrecht: breite Schultern, schmale Taille, langes, eingefallenes Gesicht.
// Von oben und hinten sieht man vor allem den Mantel: rot wie früher, zerrissen, unten zu Schlamm geworden, mit Schilf, Wurzeln, Pilzen und Moorlichtern.
// Er hat dieselben Gelenke wie der bisherige in `creeps.ts`, darum läuft er mit demselben Gang. Die Beine sind kurz, deshalb reicht das Gewand fast bis zum Boden. Im Spiel steht er noch nicht.
import * as THREE from 'three';
import { Build, G } from './creeps.ts';
import type { Draw } from './creeps.ts';
import { fine } from './models.ts';
import type { Mat } from './models.ts';
import { flesh, mirror, tube } from './flesh.ts';
import type { Blob, Flesh, Shape3, Stain, V3 } from './flesh.ts';
import { globe, lids } from './eyes.ts';
import type { Eye } from './eyes.ts';
import { O, seg, tone, blend, set, models } from './brut.ts';
import type { Add, Entwurf } from './brut.ts';

const SKIN = 0x347564, DARK = 0x0e3636, PALE = 0x88b090, RED = 0xa01c48, PLUM = 0x5c2468, MUD = 0x2c2418, GOLD = 0xd8a038, CROWN = 0xf4b438, RUST = 0x4a3420, GREEN = 0x3f8c78, IRON = 0x6a7280, BONE = [0x6a6040, 0xc4b88c, 0xb0a478], ROOT = [0x1c1412, 0x3a2a22, 0x5a4434], MOSS = [0x35501c, 0x6c8c2c, 0xa4bc4c], WEED = [0x1c3c28, 0x3c6c34, 0x7c9c3c], REED = [0x4c4a20, 0xa08c40, 0xd0b468], NAIL = [0x2c2c24, 0x6a6a50, 0xb0ac84], LAMP = 0xc8ff6a;

// ---------- Rechnen ----------
const go = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V3, b: V3) => go(a, b, -1), unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], rgb = (c: number, k = 1): V3 => { const q = new THREE.Color(c); return [q.r * k, q.g * k, q.b * k]; };
const chance = (seed: number) => { let s = seed * 7919 + 3; return () => (s = (s * 16807) % 2147483647) / 2147483647; }, soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Teilung und Anzahl, der eingestellten Feinheit angepasst. */
const cut = (n: number, least = 3) => Math.max(least, Math.round(n * [0.32, 0.54, 0.8, 1.12][fine.q])), some = (n: number) => Math.max(2, Math.round(n * [0.35, 0.62, 0.9, 1.15][fine.q])), thick = () => [1.7, 1.3, 1, 0.88][fine.q];
/** Weiches Rauschen, das keine Richtung bevorzugt. */
const mist = (p: V3, f: number, s = 0) => (Math.sin(p[0] * f + s + 1.7 * Math.sin(p[1] * f * 0.8 + s)) + Math.sin(p[1] * f * 1.1 + 2 + 1.5 * Math.sin(p[2] * f * 0.9 + s)) + Math.sin(p[2] * f * 0.95 + 4 + 1.6 * Math.sin(p[0] * f * 0.7 + s))) / 3;
/** Angelaufenes Metall: in Flecken grün, in den Vertiefungen braun. `f` passt die Flecken der Grösse des Teils an, `old` sagt, wie stark es angelaufen ist. */
const patina = (c: number, p: V3, k = 1, f = 1, old = 1): V3 => { const g = old * soft(0.05, 0.62, mist(p, 9 * f, 2)), r = old * soft(0.25, 0.8, mist(p, 15 * f, 5)); return rgb(blend(blend(c, GREEN, g * 0.72), RUST, r * 0.6), k * (0.92 + 0.16 * mist(p, 31 * f))); };

// ---------- Netze ----------
/** Formt einen Körperteil in Grösse 1 und verkleinert ihn dann: So stimmen Poren und Schatten auch an kleinen Teilen. */
function form(o: Shape3, Z: number): Pick<Flesh, 'geo' | 'hit'> { const b = (v: V3): V3 => [v[0] * Z, v[1] * Z, v[2] * Z], f = flesh({ ...o, from: b(o.from ?? O), far: (o.far ?? 0.9) * Z, blobs: o.blobs.map(q => ({ ...q, at: b(q.at), r: b(q.r), k: (q.k ?? 0.04) * Z })), paint: (o.paint ?? []).map(q => ({ ...q, at: b(q.at), r: q.r * Z })) }); f.geo.scale(1 / Z, 1 / Z, 1 / Z); return { geo: f.geo, hit: t => { const { p, n } = f.hit(b(t)); return { p: [p[0] / Z, p[1] / Z, p[2] / Z], n }; } }; }
/** Netz aus einer Formel. `us` und `vs` sind die Stellen der Spalten und Reihen, aussen ist dort, wohin u × v zeigt. `ring` schliesst `u` zum Kreis. */
function grid(us: number[], vs: number[], f: (u: number, v: number) => V3, col: (u: number, v: number, p: V3) => V3, ring = false): THREE.BufferGeometry {
  const P: number[] = [], T: number[] = [], U: number[] = [], I: number[] = [], w = us.length, n = ring ? w : w - 1;
  vs.forEach((v, j) => us.forEach((u, i) => { const p = f(u, v); P.push(...p); T.push(...col(u, v, p)); U.push(ring ? Math.abs((i / w) * 2 - 1) * 2 : i / n, j / (vs.length - 1)); }));
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * w + i, b = j * w + ((i + 1) % w), c = a + w, d = b + w; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('tint', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const steps = (n: number, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), round = (n: number) => Array.from({ length: n }, (_, i) => i / n);
/** Drehkörper um die Y-Achse. `prof` läuft aussen von unten nach oben: Radius, Höhe, Farbe. */
function turned(prof: [number, number, number][], n: number, dent = 0, old = true, f = 1): THREE.BufferGeometry { return grid(round(cut(n, 5)), prof.map((_, i) => i), (u, v) => { const a = u * Math.PI * 2, [r, y] = prof[v], R = r * (1 + dent * mist([Math.cos(a) * 1.3, y * 7, Math.sin(a) * 1.3], 4)); return [Math.cos(a) * R, y, -Math.sin(a) * R]; }, (_, v, p) => old ? patina(prof[v][2], p, 1, f) : rgb(prof[v][2], 0.88 + 0.2 * mist(p, 17)), true); }
type Spot = { p: V3; n: V3 };
/** Flaches Band, das einer Fläche folgt. `w` ist die halbe Breite, `h` die Dicke. */
function strap(way: Spot[], w: number | ((t: number) => number), h: number, col: (p: V3) => V3): THREE.BufferGeometry {
  const X = [-1, -0.8, 0, 0.8, 1], H = [-0.7, 0.75, 1, 0.75, -0.7], S = way.map(({ p, n }, i) => ({ p, n, b: unit(cross(sub(way[Math.min(way.length - 1, i + 1)].p, way[Math.max(0, i - 1)].p), n)) }));
  return grid([0, 1, 2, 3, 4], way.map((_, i) => i), (u, v) => { const { p, n, b } = S[v], W = typeof w === 'number' ? w : w(v / (way.length - 1)); return go(go(p, b, X[u] * W), n, H[u] * h); }, (u, _, p) => { const c = col(p), k = u === 0 || u === 4 ? 0.4 : 1; return [c[0] * k, c[1] * k, c[2] * k]; });
}
/** Schlauch durch Punkte mit fester Teilung: `n` Ecken rundum, `m` Schritte. */
const cord = (pts: V3[], rad: number[], c: number[], n: number, m: number, flat = 1, lit = [1]) => tube(pts, rad, cut(n), c, lit, flat, cut(m, 2));
/** Lage im Raum: `x` und `y` sind die Richtungen der eigenen Achsen, `x` richtet sich nach `y`. */
const place = (at: V3, x: V3, y: V3) => { const Y = unit(y), X = unit(go(x, Y, -(x[0] * Y[0] + x[1] * Y[1] + x[2] * Y[2]))), Z = cross(X, Y); return new THREE.Matrix4().makeBasis(new THREE.Vector3(...X), new THREE.Vector3(...Y), new THREE.Vector3(...Z)).setPosition(...at); };
/** Stellt die Y-Achse einer Form in Richtung `n`. */
const upon = (g: THREE.BufferGeometry, at: V3, n: V3) => g.applyMatrix4(place(at, Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1], n));
const dye = (g: THREE.BufferGeometry, f: (p: V3) => V3) => { const A = g.attributes.position, T: number[] = []; for (let i = 0; i < A.count; i++) T.push(...f([A.getX(i), A.getY(i), A.getZ(i)])); g.setAttribute('tint', new THREE.Float32BufferAttribute(T, 3)); return g; };

type Part = [Mat, THREE.BufferGeometry, number?];
/** Setzt eine Gruppe von Teilen an ihren Platz. */
const fix = (add: Add, l: Part[], m?: THREE.Matrix4, left = false) => { for (const [k, g, lit] of l) { const q = m ? g.clone().applyMatrix4(m) : g; set(add, k, left ? mirror(q) : q, O, O, 1, lit ?? (k === 'metal' ? 1.35 : 1.12)); } };
const flip = (v: V3, s: number): V3 => [v[0], v[1], v[2] * s];

// ---------- Was im Moor wächst ----------
/** Moorlicht: heller Kern in einem grünen Schein. */
const lamp = (p: V3, r: number): Part[] => { const ball = (k: number, c: number, lit: number, m: Mat): Part => [m, dye(new THREE.SphereGeometry(r * k, cut(12, 5), cut(9, 4)), () => rgb(c)).translate(...p), lit]; return [ball(1, LAMP, 1.55, 'glow'), ball(1.5, 0x5aff6a, 0.28, 'aura'), ...(fine.q ? [ball(2.1, 0x3ae05a, 0.12, 'aura')] : [])]; };
/** Knorrige Wurzel: schwarz, zur Spitze heller. */
const root = (pts: V3[], r: number, seed = 1, n = 7, m = pts.length * 3): Part => { const q = chance(seed), k = pts.length * 2; return ['skin1', cord(pts, Array.from({ length: k }, (_, i) => r * (1 - 0.88 * (i / (k - 1)) ** 1.3) * (0.82 + q() * 0.36)), ROOT, n, m)]; };
/** Pilz mit Hut. Leuchtet er, scheint das Licht unter dem Hut hervor. */
function shroom(s: Spot, r: number, seed: number, glow = true): Part[] {
  const q = chance(seed), up = unit(go(s.n, [(q() - 0.5) * 0.5, 0.8, (q() - 0.5) * 0.5], 1)), P = (u: number): V3 => go(go(s.p, s.n, Math.min(u, 0.6) * r), up, Math.max(0, u - 0.6) * r), c = glow ? 0x5ac8a0 : 0xb06a3c;
  return [['skin1', cord([P(-0.6), P(0.5), P(1.2), P(1.7)], [0.36 * r, 0.26 * r, 0.22 * r, 0.24 * r], [0x7a7a5c, 0xc0c494], 6, 4)], [glow ? 'glow' : 'skin1', cord([P(1.5), P(1.48), P(1.52)], [0.2 * r, 0.6 * r, 0.93 * r], [glow ? LAMP : 0xd8b080], 9, 2), glow ? 1.1 : 1], ['skin2', cord([P(1.5), P(1.52), P(1.7), P(1.98), P(2.22), P(2.34), P(2.37)], [0.9 * r, 1.02 * r, 1.0 * r, 0.82 * r, 0.54 * r, 0.22 * r, 0.01 * r], [tone(c, 1.3), c, tone(c, 0.75), tone(c, 0.6)], 11, 7)]];
}
/** Halm oder Strähne: breit am Ansatz, spitz am Ende. Hängt nach `lay`. */
function blade(p: V3, d: V3, l: number, w: number, c: number[], lay: V3, seed: number, m: Mat = 'skin1'): Part { const q = chance(seed + 11), D = unit(d), j: V3 = [(q() - 0.5) * 0.8, (q() - 0.5) * 0.4, (q() - 0.5) * 0.8], k = l * (0.7 + q() * 0.6), a = go(go(p, D, k * 0.45), j, k * 0.12); return [m, tube([go(p, D, -0.02), a, go(go(go(p, D, k * 0.85), lay, k * 0.45), j, k * 0.3)], [w * 0.8, w, w * 0.62, w * 0.04], cut(5), c, [1], 0.45, [2, 3, 3, 4][fine.q])]; }

/** Ausgefranster Saum: ungleich breite Zipfel mit tiefen Rissen dazwischen. `cols` liefert die Spalten von 0 bis 1, `drop` die Länge dort von 0 bis 1. */
function ragged(n: number, seed: number, loop = false) {
  const q = chance(seed), at = [0, ...Array.from({ length: n - 1 }, (_, i) => (i + 1 + (q() - 0.5) * 0.5) / n), 1], tip = Array.from({ length: n }, () => 0.72 + q() * 0.28), rip = Array.from({ length: n + 1 }, () => q() * 0.42); if (loop) rip[n] = rip[0]; const lean = Array.from({ length: n }, () => 0.35 + q() * 0.3);
  const find = (x: number) => { let i = 0; while (i < n - 1 && x >= at[i + 1]) i++; return i; };
  return { cols: (k: number) => Array.from({ length: n }, (_, i) => round(k).map(t => at[i] + (at[i + 1] - at[i]) * t)).flat().concat(loop ? [] : [1]),
    drop: (x: number) => { const i = find(x), t = (x - at[i]) / (at[i + 1] - at[i]), up = t < lean[i], e = up ? t / lean[i] : (1 - t) / (1 - lean[i]), low = up ? rip[i] : rip[i + 1]; return low + (tip[i] - low) * e ** 0.55; } };
}

// ---------- Kopf ----------
/** Kopf in Kopfradien um seine Mitte: lang, schmal, eingefallen. */
const HEAD: V3 = [0.205, 1.705, 0], R = 0.255, EYE: V3 = [0.555, 0.1, 0.285], EYES = 0.165;
function skull(): Shape3 {
  const B: Blob[] = [
    { at: [-0.14, 0.38, 0], r: [0.78, 0.7, 0.66], one: true }, { at: [-0.5, 0, 0], r: [0.46, 0.6, 0.54], k: 0.3, one: true }, { at: [0.22, -0.28, 0], r: [0.52, 0.76, 0.48], k: 0.25, one: true },
    // Langer Kiefer, spitzes Kinn
    { at: [0.28, -0.86, 0], r: [0.42, 0.32, 0.34], k: 0.2, one: true }, { at: [0.56, -1.08, 0], r: [0.2, 0.2, 0.2], k: 0.14, one: true },
    // Hohe Wangenknochen, darunter tiefe Kuhlen
    { at: [0.42, -0.15, 0.41], r: [0.27, 0.12, 0.16], k: 0.2, ry: 0.5, rx: -0.25 }, { at: [0.46, -0.6, 0.55], r: [0.32, 0.3, 0.22], k: 0.24, cut: true }, { at: [0.15, 0.28, 0.82], r: [0.32, 0.24, 0.2], k: 0.16, cut: true },
    // Brauen: schwer, zur Nase hin tief
    { at: [0.67, 0.33, 0.27], r: [0.22, 0.1, 0.31], k: 0.1, rx: -0.3, ry: 0.35 }, { at: [0.72, 0.27, 0], r: [0.14, 0.13, 0.14], k: 0.1, one: true },
    // Augenhöhlen
    { at: [0.84, 0.09, 0.28], r: [0.27, 0.19, 0.18], k: 0.12, cut: true }, { at: [0.72, -0.12, 0.3], r: [0.12, 0.035, 0.17], k: 0.06, cut: true, rx: 0.12 },
    // Nase: schmal, gebogen, mit scharfem Rücken
    { at: [0.76, 0.1, 0], r: [0.14, 0.3, 0.085], k: 0.09, one: true, rz: 0.12 }, { at: [0.86, -0.06, 0], r: [0.13, 0.15, 0.085], k: 0.08, one: true }, { at: [0.88, -0.24, 0], r: [0.13, 0.13, 0.095], k: 0.07, one: true }, { at: [0.78, -0.29, 0.1], r: [0.12, 0.075, 0.055], k: 0.05 }, { at: [0.88, -0.36, 0.05], r: [0.07, 0.05, 0.034], k: 0.025, cut: true },
    // Mund: schmal und bitter, die Winkel ziehen nach unten
    { at: [0.68, -0.56, 0], r: [0.12, 0.06, 0.2], k: 0.1, one: true }, { at: [0.67, -0.72, 0], r: [0.115, 0.05, 0.13], k: 0.09, one: true }, { at: [0.88, -0.625, 0], r: [0.15, 0.017, 0.09], k: 0.03, cut: true, one: true }, { at: [0.85, -0.65, 0.1], r: [0.15, 0.017, 0.07], k: 0.03, cut: true, rx: 0.45 }, { at: [0.78, -0.72, 0.185], r: [0.16, 0.02, 0.085], k: 0.035, cut: true, rx: 0.95 },
    // Falten: von der Nase zum Mund, zornig über der Nase, quer über die Stirn
    { at: [0.7, -0.47, 0.25], r: [0.18, 0.026, 0.18], k: 0.06, cut: true, rx: 1.0 }, { at: [0.84, 0.36, 0.05], r: [0.1, 0.12, 0.014], k: 0.04, cut: true, rx: 0.15 }, ...[0, 1].map((i): Blob => ({ at: [0.68 - i * 0.05, 0.5 + i * 0.09, 0], r: [0.1, 0.016, 0.34], k: 0.04, cut: true, one: true })),
  ];
  const P: Stain[] = [
    { at: [0.8, 0.09, 0.3], r: 0.27, c: 0x0c2c34, a: 0.95 }, { at: [0.6, -0.56, 0.45], r: 0.32, c: DARK, a: 0.75 }, { at: [0.5, -0.12, 0.45], r: 0.18, c: PALE, a: 0.8 }, { at: [0.95, -0.05, 0], r: 0.17, c: PALE, a: 0.7, one: true }, { at: [0.75, -1.05, 0], r: 0.26, c: PALE, a: 0.55, one: true }, { at: [0.72, 0.4, 0.25], r: 0.17, c: PALE, a: 0.6 }, { at: [0.68, 0.55, 0], r: 0.3, c: PALE, a: 0.4, one: true },
    { at: [0.77, -0.627, 0.04], r: 0.05, c: 0x10181a, a: 0.9 }, { at: [0.75, -0.65, 0.12], r: 0.05, c: 0x10181a, a: 0.9 }, { at: [0.7, -0.74, 0.2], r: 0.06, c: 0x10181a, a: 0.8 }, { at: [0.82, -0.6, 0.06], r: 0.13, c: 0x54587c, a: 0.55 }, { at: [0.92, -0.36, 0.05], r: 0.07, c: 0x081418, a: 0.95 }, { at: [0.8, -0.12, 0.32], r: 0.12, c: 0x5a3c64, a: 0.6 }, { at: [-0.3, 0.95, 0], r: 0.75, c: 0x14241c, a: 1, one: true }, { at: [-0.8, 0.2, 0], r: 0.8, c: 0x14241c, a: 1, one: true }, { at: [0.1, 0.3, 0.7], r: 0.32, c: DARK, a: 0.6 }, { at: [0.4, -1.2, 0], r: 0.35, c: 0x2c4424, a: 0.6, one: true },
  ];
  return { from: [0.12, -0.2, 0], far: 2.1, seg: seg(66, 60), skin: SKIN, rough: 0.008, blobs: B, paint: P };
}
function head(b: Build) {
  const H = b.part('head', [0.16, 1.32, 0], 'chest'), f = flesh(skull()), M = new THREE.Matrix4().makeScale(R, R, R).setPosition(...HEAD), on = (l: Part[]) => fix(H, l, M); on([['skin1', f.geo]]);
  // Hals: sehnig, steckt tief zwischen den Schultern
  fix(H, [['skin1', cord([[-0.02, 1.26, 0], [0.02, 1.38, 0], [0.08, 1.5, 0], [0.13, 1.6, 0]], [0.18, 0.135, 0.12, 0.12], [DARK, SKIN], 18, 8)], ...[1, -1].flatMap((s): Part[] => [['skin1', cord([[0.09, 1.31, 0.03 * s], [0.112, 1.4, 0.06 * s], [0.12, 1.5, 0.09 * s], [0.1, 1.59, 0.1 * s]], [0.012, 0.022, 0.022, 0.01], [SKIN, blend(SKIN, PALE, 0.4), SKIN], 9, 8)]])]);
  const E: Eye = { iris: 0xb4ee2c, white: 0x8ca888, wide: 0.74, pupil: 0.36, shape: 'round', glow: 2, up: 0.34, low: 0.27, mood: 0.75, lid: blend(SKIN, DARK, 0.6), rim: 0x4c2c48, lash: 0x081414, turn: 0.26, tilt: 0.04, span: 0.98, fat: 1.35 };
  for (const s of [1, -1]) {
    const p: V3 = [EYE[0], EYE[1], EYE[2] * s], at = go(HEAD, p, R); set(H, 'eye', globe(EYES, E, s), at, O, R); set(H, 'skin1', lids(EYES, E, s, q => { const n = f.near(go(q, p, 1)); return { ...n, p: sub(n.p, p) }; }), at, O, R);
    // Ohr: lang, dünn, ausgefranst
    const N = b.part(s > 0 ? 'earR' : 'earL', [0.24, 1.5, s * 0.27], 'head'), g = flesh({ from: [0, -0.15, 0], far: 1.7, seg: seg(16, 20), skin: SKIN, rough: 0.012, blobs: [{ at: [0, -0.5, 0], r: [0.2, 0.42, 0.26], one: true }, { at: [0, 0.05, 0], r: [0.13, 0.62, 0.32], k: 0.2, one: true }, { at: [0, 0.8, 0], r: [0.07, 0.62, 0.13], k: 0.2, one: true }, { at: [0.2, 0.05, 0], r: [0.17, 0.5, 0.18], k: 0.08, cut: true, one: true }, { at: [0, 0.36, 0.36], r: [0.4, 0.06, 0.2], k: 0.04, cut: true, one: true, rx: -0.5 }], paint: [{ at: [0.1, 0, 0], r: 0.35, c: 0x5a3c64, a: 0.8, one: true }, { at: [0, 1.2, 0], r: 0.5, c: DARK, a: 0.8, one: true }] }).geo;
    set(N, 'skin1', s > 0 ? g : mirror(g), [0.155, 1.73, s * 0.185], [s * 1.25, s * 0.15, 0.4], 0.12);
    if (fine.q && s < 0) fix(N, [0, 1].map((i): Part => ['metal', dye(new THREE.TorusGeometry(0.021, 0.0055, cut(7, 4), cut(16, 8)), p => patina(GOLD, p)).translate(0.13 - i * 0.015, 1.71 + i * 0.018, -0.255 - i * 0.04)]));
  }
  crown(on, f); beard(on, f);
}
/** Die Krone: sieben Zacken aus angelaufenem Gold wie früher. Schwarzes Wurzelholz wächst aus dem Schädel hindurch, hält sie fest und steigt als Geweih auf. */
function crown(on: (l: Part[]) => void, f: Flesh) {
  const c0: V3 = [-0.12, 0.66, 0], rim = (a: number, y: number, out = 0): V3 => [c0[0] + Math.cos(a) * (0.83 + out), c0[1] + y, Math.sin(a) * (0.72 + out)], out = (a: number): V3 => unit([Math.cos(a), 0.05, Math.sin(a) * 1.1]);
  const prof: [number, number, number][] = [[-0.1, -0.04, 0.4], [0.0, -0.05, 0.7], [0.055, -0.03, 1.15], [0.055, 0.02, 1.1], [0.02, 0.035, 0.5], [0.02, 0.17, 0.95], [0.025, 0.21, 0.5], [0.07, 0.225, 1.15], [0.07, 0.275, 1.2], [0.02, 0.29, 0.8], [-0.1, 0.25, 0.35]];
  on([['metal', grid(round(cut(56, 14)), prof.map((_, i) => i), (u, v) => rim(-u * Math.PI * 2, prof[v][1] + 0.012 * mist([u * 9, v, 1], 1.5), prof[v][0]), (_, v, p) => patina(CROWN, p, prof[v][2], 0.45, 0.45), true)]]);
  // Zacken: geschmiedete Blätter mit Grat. Zwei sind abgebrochen
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, o = out(a), side: V3 = [-Math.sin(a), 0, Math.cos(a)], cutOff = i === 2 || i === 4, l = i === 0 ? 0.98 : [0, 0.84, 0.46, 0.8, 0.36, 0.84, 0.84][i], base = rim(a, 0.22, 0.01), n = cut(8, 4);
    on([['metal', grid(round(cut(11, 4)), steps(n), (u, v) => { const t = u * Math.PI * 2, w = (0.235 + 0.05 * Math.sin(v * Math.PI)) * (cutOff ? 1 - 0.45 * v : (1 - v) ** 0.75 + 0.012), y = v * l + (cutOff && v > 0.9 ? 0.1 * Math.sin(u * 19) : 0); return go(go(go(base, [0, 1, 0], y), o, 0.02 + 0.26 * v * v * l + Math.cos(t) * 0.055 * (1 - v * 0.7) * (1 - 0.6 * Math.abs(Math.sin(t)))), side, -Math.sin(t) * w); }, (u, v, p) => patina(CROWN, p, 0.78 + 0.4 * v + 0.2 * Math.cos(u * Math.PI * 2), 0.45, 0.45), true)]]);
    if (fine.q && i) on([['metal', upon(turned([[0.075, 0, tone(GOLD, 0.6)], [0.07, 0.03, GOLD], [0.04, 0.055, tone(GOLD, 1.2)], [0.001, 0.06, GOLD]], 11, 0, true, 0.5), rim(a, 0.1, 0.015), o)]]); }
  // Rubin über der Stirn, in Gold gefasst
  const g = new THREE.OctahedronGeometry(0.13, 0); g.scale(0.5, 1.25, 0.9); on([['metal', upon(turned([[0.2, 0, tone(GOLD, 0.5)], [0.19, 0.05, GOLD], [0.15, 0.07, tone(GOLD, 1.2)], [0.1, 0.03, RUST]], 16, 0, true, 0.5), rim(0, 0.12, 0.01), [1, 0.05, 0])], ['skin2', dye(g.toNonIndexed(), () => rgb(0xe02050)).translate(...rim(0, 0.12, 0.085)), 1.9]]);
  // Geweih aus Wurzelholz
  for (const s of [1, -1]) { const F = (l: V3[]) => l.map(v => flip(v, s)); on([
    root(F([[-0.1, 0.55, 0.45], [-0.14, 0.92, 0.82], [-0.3, 1.32, 1.16], [-0.36, 1.88, 1.46], [-0.2, 2.48, 1.58], [0.06, 3.0, 1.38]]), 0.2, 5, 12, 22), root(F([[-0.3, 1.27, 1.11], [0.02, 1.5, 1.34], [0.3, 1.88, 1.38], [0.42, 2.25, 1.22]]), 0.12, 6, 9, 12), root(F([[-0.36, 1.82, 1.43], [-0.6, 2.15, 1.68], [-0.66, 2.6, 1.76]]), 0.1, 7, 8, 10), root(F([[-0.26, 2.3, 1.55], [-0.42, 2.7, 1.42], [-0.4, 3.1, 1.16]]), 0.085, 8, 8, 9), root(F([[-0.2, 1.1, 1.02], [-0.5, 1.35, 1.12], [-0.78, 1.78, 1.1]]), 0.09, 9, 8, 9),
  ]);
    // Wurzeln greifen über den Reif und in die Schläfen
    const grip = (w: [V3, number][], r: number, k: number) => on([root(w.map(([v, h]) => { const q = f.hit(flip(v, s)); return go(q.p, q.n, h); }), r, k, 7, 14)]); if (fine.q) { grip([[[0, 1.1, 0.7], 0.12], [[0.2, 0.8, 0.8], 0.17], [[0.3, 0.5, 0.75], 0.07], [[0.3, 0.2, 0.7], 0.02], [[0.36, -0.05, 0.62], 0.0]], 0.075, 3); grip([[[-0.1, 1.1, 0.7], 0.12], [[-0.2, 0.75, 0.8], 0.18], [[-0.15, 0.4, 0.8], 0.06], [[-0.2, 0.0, 0.8], 0.01]], 0.08, 4); grip([[[0.3, 1.2, 0.35], 0.1], [[0.55, 0.85, 0.5], 0.16], [[0.6, 0.58, 0.44], 0.05], [[0.62, 0.47, 0.36], 0.0]], 0.05, 5); }
    on([blade(flip([-0.34, 1.7, 1.37], s), [0, -1, 0], 0.7, 0.05 * thick(), WEED, [0, -1, 0], 4), blade(flip([0.2, 1.72, 1.36], s), [0, -1, 0], 0.5, 0.045 * thick(), MOSS, [0, -1, 0], 6)]);
  }
}
/** Bart und Haar: Schlingpflanzen, Algen und Wurzeln. Augen und Mund bleiben frei. */
function beard(on: (l: Part[]) => void, f: Flesh) {
  const k = thick(), q = chance(21), n = some(50);
  // Bart: setzt am Kiefer an, in der Mitte am längsten
  for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * 2 - 1, row = i % 3, a = x * 1.35, h = f.hit([0.12 + Math.cos(a) * 0.55, -1.12 + 0.34 * x * x - row * 0.07, Math.sin(a) * 0.52]), l = (1.75 - 0.95 * Math.abs(x) ** 1.3) * (0.78 + q() * 0.34), z = h.p[2], w = Math.sin(i * 7.3) * 0.15, p = h.p, kind = i % 4;
    const pts: V3[] = [go(p, h.n, -0.04), [p[0] + 0.12 + 0.05 * (2 - row), p[1] - 0.16, z * 1.06], [p[0] + 0.16 + 0.04 * (2 - row), p[1] - l * 0.45, z * 0.95 + w], [p[0] + 0.1 + 0.04 * (2 - row), p[1] - l * 0.78, z * 0.72 - w * 0.6], [p[0] + 0.12, p[1] - l, z * 0.52 + w * 0.8]];
    if (kind === 0) on([root(pts, 0.056 * k, i + 2, 7, 12)]); else on([[kind === 2 ? 'skin2' : 'skin1', cord(pts, [0.05 * k, 0.062 * k, 0.056 * k, 0.036 * k, 0.005], kind === 1 ? WEED : kind === 2 ? [0x16302a, 0x2c5a44, 0x4c8454] : [0x2c4420, 0x5c7a30, 0x8ca048], 6, 12, 0.6)]]);
    if (fine.q > 1 && kind === 1) for (const t of [2, 3]) on([blade(pts[t], [0.4, -0.3, (i % 2 ? 1 : -1) * 0.8], 0.2, 0.05, WEED, [0, -1, 0], i + t)]); }
  for (const s of [1, -1]) {
    // Schnurrbart: beginnt neben der Nase, fällt neben dem Mund herab
    for (const [z, l, c] of [[0.13, 0.9, 0], [0.19, 1.05, 1], [0.25, 0.8, 2]] as const) { const h = f.hit([0.8, -0.46 - z * 0.25, z * s]); on([['skin1', cord([go(h.p, h.n, -0.02), flip([h.p[0] + 0.05, h.p[1] - 0.09, z + 0.13], s), flip([0.62, -0.85, z + 0.2], s), flip([0.62, -0.75 - l * 0.6, z + 0.17], s), flip([0.66, -0.7 - l, z + 0.1], s)], [0.024 * k, 0.04 * k, 0.04 * k, 0.028 * k, 0.004], [WEED, [0x2c4420, 0x5c7a30, 0x8ca048], WEED][c], 6, 11, 0.7)]]); }
    // Brauen aus Moos
    for (let i = 0; i < some(9); i++) { const t = i / (some(9) - 1), h = f.hit([0.75 - t * 0.12, 0.32 + t * 0.16, (0.09 + t * 0.42) * s]); on([blade(h.p, unit([0.5, 0.25 + t * 0.5, (0.5 + t) * s]), 0.17 + 0.07 * t, 0.034 * k, [0x20341c, 0x4c6a2c, 0x88a048], [0, -0.4, s * 0.5], i)]); }
    // Nasses Haar: fällt hinter den Ohren auf den Mantel
    for (let i = 0; i < some(11); i++) { const t = (i + 0.5) / some(11), a = 1.85 + t * 1.25, h = f.hit([-0.12 + Math.cos(a) * 0.8, 0.42, Math.sin(a) * 0.75 * s]), l = 1.35 + q() * 0.6, d: V3 = [Math.cos(a), 0, Math.sin(a) * s]; on([[i % 3 ? 'skin2' : 'skin1', cord([go(h.p, h.n, 0.0), go([h.p[0], h.p[1] - 0.3, h.p[2]], d, 0.09), go([h.p[0], h.p[1] - l * 0.55, h.p[2]], d, 0.06), go([h.p[0], h.p[1] - l, h.p[2]], d, 0.16)], [0.07 * k, 0.085 * k, 0.065 * k, 0.006], i % 3 ? [0x122420, 0x24443a, 0x3a6448] : WEED, 6, 9, 0.5)]]); }
  }
}

// ---------- Rumpf ----------
const CHEST: Shape3 = { from: [0, 1.08, 0], far: 0.8, seg: [0, 0], skin: SKIN, rough: 0.01, blobs: [
  { at: [-0.03, 1.1, 0], r: [0.27, 0.29, 0.42], one: true }, { at: [-0.04, 1.28, 0.32], r: [0.19, 0.14, 0.3], k: 0.12 }, { at: [0, 1.36, 0], r: [0.17, 0.13, 0.2], k: 0.12, one: true }, { at: [0, 0.86, 0], r: [0.2, 0.18, 0.28], k: 0.14, one: true },
  { at: [0.17, 1.03, -0.29], r: [0.2, 0.15, 0.17], k: 0.05, cut: true, one: true }],
  paint: [{ at: [0.12, 1.03, -0.22], r: 0.2, c: 0x06181a, a: 0.98, one: true }, { at: [0.06, 1.0, -0.16], r: 0.11, c: 0x5ac83a, a: 0.8, one: true }, { at: [0.25, 1.2, 0], r: 0.2, c: PALE, a: 0.4, one: true }, { at: [-0.3, 1.1, 0], r: 0.35, c: DARK, a: 0.7, one: true }] };
function torso(b: Build) {
  const B = b.part('body', [0, 0.52, 0], ''), C = b.part('chest', [-0.02, 0.8, 0]), U = b.part('belly', [0.05, 0.82, 0], 'chest'), f = form({ ...CHEST, seg: seg(40, 44) }, 1.8); fix(C, [['skin1', f.geo]]);
  // Bauch: eingefallen, mit Wurzeln durchwachsen, darüber zwei Eisenreifen
  fix(U, [['skin1', form({ from: [0, 0.84, 0], seg: seg(14, 24), skin: blend(SKIN, DARK, 0.4), rough: 0.008, blobs: [{ at: [0, 0.86, 0], r: [0.225, 0.17, 0.3], one: true }] }, 1.8).geo]]);

  // Brustpanzer: einst vergoldet. Links ist er aufgebrochen, dort sieht man Rippen, Wurzeln und ein Licht
  const q = chance(8), jag = Array.from({ length: 40 }, () => q() - 0.5), rag = (v: number, s: number) => { const x = v * 9, i = Math.floor(x), t = x - i; return 0.2 * (jag[i + s] * (1 - t) + jag[i + 1 + s] * t); }, hole = (v: number) => Math.max(0, Math.sin(Math.PI * Math.min(1, v * 1.12))) ** 0.7;
  const A0 = (v: number) => -0.68 + 0.56 * hole(v) + rag(v, 0), A1 = (v: number) => Math.PI * 2 - 0.86 - 0.62 * hole(v) + rag(v, 14), Y = (v: number, a: number) => 0.83 + v * (0.47 + 0.05 * Math.cos(a) ** 2 * (Math.cos(a) > 0 ? -1.2 : 0.6));
  const mail = (a: number, v: number, up = 0): Spot => { const y = Y(v, a), h = f.hit([Math.cos(a) * 0.3, y, Math.sin(a) * 0.4]), c = Math.cos(a), pec = 0.03 * Math.exp(-(((y - 1.14) / 0.075) ** 2)) * soft(0.1, 0.7, c) * (1 - 0.9 * Math.exp(-((Math.sin(a) / 0.13) ** 2))), n = unit([h.n[0], h.n[1] * 0.6, h.n[2]]); return { p: go(h.p, n, 0.02 + pec + up), n }; };
  const vs = steps(cut(20, 6)); fix(C, [['metal', grid(steps(cut(52, 14)), vs, (u, v) => { const a = A0(v) + (A1(v) - A0(v)) * (1 - u); return mail(a, v, u < 0.001 || u > 0.999 ? -0.004 : 0).p; }, (u, v, p) => { const y = p[1], c = Math.abs(p[2]), groove = 1 - 0.45 * Math.exp(-(((y - (1.07 + c * 0.2)) / 0.014) ** 2)) - 0.35 * Math.exp(-(((y - 0.97) / 0.01) ** 2)), edge = Math.min(u, 1 - u) < 0.03 ? 0.5 : 1; return patina(GOLD, p, 0.82 * groove * edge * (0.85 + 0.25 * v)); })]]);
  const lip = (a: (v: number) => number): Spot[] => steps(cut(20, 7)).map(v => mail(a(v), v, 0.004)), ring = (v: number): Spot[] => steps(cut(44, 14)).map(u => mail(A0(v) + (A1(v) - A0(v)) * u, v, 0.004)); for (const w of [lip(A0), lip(A1)]) fix(C, [['metal', strap(w, 0.011, 0.012, p => patina(tone(GOLD, 0.8), p))]]); for (const v of [0.02, 0.98]) fix(C, [['metal', strap(ring(v), 0.02, 0.014, p => patina(tone(GOLD, 1.1), p))]]);
  // Rippen über der Höhle, dazwischen Wurzeln und ein Moorlicht
  for (let i = 0; i < 4; i++) { const y = 0.925 + i * 0.066, P = (a: number, k: number, d: number): V3 => [-0.03 + Math.cos(a) * 0.25 * k, y + d, Math.sin(a) * 0.375 * k]; fix(C, [['skin1', cord([P(-0.02, 0.86, -0.03), P(-0.3, 0.96, -0.022), P(-0.7, 0.99, 0), P(-1.15, 0.97, 0.03), P(-1.6, 0.84, 0.05)], [0.015, 0.019, 0.017, 0.018, 0.014], [BONE[0], BONE[1], BONE[1], BONE[2], BONE[0]], 8, 12, 0.8)]]); }
  fix(C, lamp([0.09, 1.02, -0.2], 0.036)); fix(C, [root([[0.05, 0.82, -0.12], [0.2, 0.9, -0.22], [0.16, 1.0, -0.33], [0.2, 1.1, -0.24], [0.28, 1.18, -0.16], [0.24, 1.27, -0.2]], 0.026, 3, 8, 16), root([[0.0, 0.83, -0.24], [0.12, 0.93, -0.36], [0.02, 1.05, -0.4], [0.1, 1.17, -0.34], [0.05, 1.27, -0.36]], 0.021, 5, 7, 14), root([[0.18, 0.86, -0.1], [0.27, 0.94, -0.12], [0.25, 1.02, -0.24], [0.17, 1.08, -0.35]], 0.015, 6, 6, 10)]);

  collar(C, f); cape(b); robe(B); medal(C, f);
}
/** Gliederkette aus Gold, wie sie Könige über den Schultern tragen, mit einem trüben Stein in der Mitte. */
function medal(C: Add, f: Pick<Flesh, 'hit'>) {
  const n = fine.q > 1 ? 9 : 6; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const t = (i + 0.7) / n, h = f.hit([0.12 + 0.18 * t ** 0.7, 1.35 - 0.2 * t ** 1.5, (0.27 - 0.25 * t) * s]), d = unit(go(h.n, [1, 0.2, 0], 0.5)), p = go(h.p, h.n, 0.044 + 0.014 * soft(0.3, 0.9, t)), r = 0.026; fix(C, [['metal', upon(turned(i % 2 ? [[r, -0.006, RUST], [r * 1.05, 0.004, GOLD], [r * 0.8, 0.014, tone(GOLD, 1.2)], [r * 0.35, 0.02, tone(GOLD, 1.1)], [0.001, 0.021, GOLD]] : [[r * 0.95, -0.006, RUST], [r, 0.006, tone(GOLD, 1.1)], [r * 0.8, 0.012, tone(GOLD, 1.2)], [r * 0.55, 0.002, RUST], [0.001, 0.0, 0x203c30]], 12), p, d)]]); }
}
/** Schulterkragen aus Moos und Schilf, dahinter ein hoher, zerrissener Stehkragen auf schwarzen Wurzelrippen. */
function collar(C: Add, f: Pick<Flesh, 'hit'>) {
  // Kragen: steht hinter dem Kopf, zu den Seiten fällt er ab. `x` von -1 bis 1, `v` vom Hals zum Rand
  const tall = (x: number) => 0.4 * (1 - 0.62 * x * x), at = (x: number, v: number, t = 0): V3 => { const a = x * 1.75, up = tall(x) * v, r = 0.02 + 0.2 * Math.max(0, v) ** 1.5 + t; return [-0.02 - Math.cos(a) * (0.2 + r), 1.36 + up, Math.sin(a) * (0.27 + r)]; };
  const n = ragged(9, 4), us = n.cols([1, 2, 4, 6][fine.q]), e = (u: number) => 0.8 + 0.24 * n.drop(u), m = us.length, X = (i: number) => (i < m ? 1 - us[i] : us[i - m]), vs = steps(cut(9, 3));
  fix(C, [['skin1', grid(Array.from({ length: m * 2 }, (_, i) => i), vs, (i, v) => { const u = X(i), x = u * 2 - 1; return at(x, v * e(u), (i < m ? 0.007 : -0.007) * (v > 0.99 ? 0 : 1) + 0.012 * Math.cos(x * 24) * v); }, (i, v, p) => { const x = X(i) * 2 - 1, k = 0.62 + 0.3 * Math.cos(x * 24); return rgb(blend(blend(i < m ? RED : PLUM, MUD, 0.75 * soft(0.55, 1.05, v + 0.25 * mist(p, 12))), MOSS[1], 0.5 * soft(0.35, 0.8, mist(p, 9, 4)) * (1 - v)), k * (i < m ? 1 : 0.85)); }, true)]].map(([k, g]) => [k as Mat, back(g as THREE.BufferGeometry)] as Part));
  for (let i = 0; i < 7; i++) { const x = (i / 6) * 1.84 - 0.92; fix(C, [root([at(x, -0.1, 0.014), at(x, 0.3, 0.016), at(x, 0.7, 0.018), at(x * 1.02, 1.05, 0.03), at(x * 1.06, 1.25, 0.03)], 0.021, i + 3, 6, 9)]); }
  // Moos und Schilf liegen rund um den Hals auf den Schultern, vorn offen
  const k = thick(); for (let row = 0; row < 5; row++) { const m = some(56 - row * 4); for (let i = 0; i < m; i++) { const a = 0.78 + ((i + (row % 2) * 0.5) / m) * (Math.PI * 2 - 1.56), far = 0.4 - row * 0.048, h = f.hit([Math.cos(a) * far * 0.7 - 0.03, 1.36 + row * 0.012, Math.sin(a) * far * 1.05]), out: V3 = [Math.cos(a), 0, Math.sin(a)], reed = (i * 5 + row * 3) % 7 < 2; fix(C, [blade(go(h.p, h.n, 0.006 + row * 0.008), unit(go(go(h.n, out, 1.2), [0, 1, 0], 0.15 + row * 0.12)), reed ? 0.23 : 0.14, (reed ? 0.01 : 0.019) * k, reed ? REED : i % 3 ? MOSS : WEED, [0, -1, 0], i * 7 + row)]); } }
  // Pilze und Lichter auf den Schultern, dort sieht sie die Kamera im Spiel
  const S: [number, number, number][] = [[2.5, 0.38, 0.034], [2.2, 0.42, 0.024], [2.8, 0.33, 0.022], [-2.35, 0.38, 0.036], [-2.7, 0.42, 0.025], [-2.0, 0.42, 0.02], [1.75, 0.42, 0.02]]; S.forEach(([a, r, w], i) => { const h = f.hit([Math.cos(a) * r * 0.72 - 0.03, 1.38, Math.sin(a) * r]); if (fine.q || i % 3 === 0) fix(C, shroom({ p: go(h.p, h.n, 0.035), n: unit(go(h.n, [Math.cos(a), 0.6, Math.sin(a)], 0.6)) }, w * 1.25, i + 2)); });
}

// ---------- Mantel ----------
/** Fläche des Mantels. `x` läuft von -1 (links) bis 1 (rechts), `h` von 0 am Hals bis 1 am Boden. Er hängt hinter Armen und Beinen, darum stossen sie beim Gehen nicht durch. */
function sheet(x: number, h: number): V3 {
  const a = x * 1.3, back = 0.44 + 0.24 * h + 0.36 * Math.max(0, h) ** 2.4, W = 0.16 + 0.14 * Math.exp(-h * 18) + 0.1 * h, Z = 0.52 + 0.24 * (1 - Math.exp(-h * 9)) + 0.18 * h, c = Math.cos(a), s = Math.sin(a), y = 1.43 - 1.45 * h - 0.06 * x * x * (1 - h);
  const w = Math.cos(x * 16 + 1.1 * Math.sin(h * 2.6 + x * 2)), fold = (0.008 + 0.05 * h) * (w - 0.35 * Math.abs(w)) + 0.02 * h * Math.sin(x * 37 + h * 5);
  return [-back + (1 - c) * W - c * fold - 0.012, y, (s / 0.9636) * Z + s * fold];
}
const face = (x: number, h: number, up = 0): Spot => { const e = 0.004, p = sheet(x, h), n = unit(cross(sub(sheet(x + e, h), sheet(x - e, h)), sub(sheet(x, h - e), sheet(x, h + e)))), m: V3 = n[0] * -Math.cos(x * 1.3) + n[2] * Math.sin(x * 1.3) < 0 ? [-n[0], -n[1], -n[2]] : n; return { p: go(p, m, up), n: m }; };
function cape(b: Build) {
  const C = b.part('cape', [-0.4, 1.42, 0], 'chest'), n = ragged(12, 11), us = n.cols([2, 4, 7, 11][fine.q]), m = us.length, long = (u: number) => 0.76 + 0.3 * n.drop(u) - 0.1 * (u * 2 - 1) ** 4, X = (i: number) => (i < m ? 1 - us[i] : us[i - m]), vs = steps(cut(26, 7));
  // Aussen Königsrot, das nach unten im Schlamm versinkt, innen dunkles Violett
  fix(C, [['skin1', grid(Array.from({ length: m * 2 }, (_, i) => i), vs, (i, v) => { const u = X(i), h = v * long(u); return face(u * 2 - 1, h, v > 0.99 ? 0 : i < m ? 0.009 : -0.009).p; }, (i, v, p) => {
    const u = X(i), x = u * 2 - 1, h = v * long(u), w = Math.cos(x * 16 + 1.1 * Math.sin(h * 2.6 + x * 2)), wet = soft(0.42, 0.98, h + 0.13 * mist(p, 8, 1) + 0.07 * mist(p, 23, 5)), c = blend(blend(i < m ? RED : tone(PLUM, 0.75), MUD, wet * 0.92), MOSS[1], 0.55 * soft(0.3, 0.75, mist(p, 6, 3)) * soft(0.15, 0.5, h));
    return rgb(c, (0.66 + 0.4 * w * (0.4 + 0.6 * soft(0, 0.3, h))) * (i < m ? 1 : 0.7) * (0.95 + 0.12 * mist(p, 27))); }, true)]]);
  const gold = (k: number) => (p: V3) => patina(GOLD, p, k), line = (pts: [number, number][], w: number, up = 0.011, k = 0.9): Part => { const l: Spot[] = [], d = [2, 4, 6, 9][fine.q]; pts.forEach(([x, h], i) => { const q = pts[i + 1]; if (q) for (let j = 0; j < d; j++) l.push(face(x + ((q[0] - x) * j) / d, h + ((q[1] - h) * j) / d, up)); else l.push(face(x, h, up)); }); return ['metal', strap(l, w, 0.006, gold(k))]; };
  // Goldborte an beiden Seiten und gesticktes Wappen: eine Krone über drei Wellen
  for (const s of [1, -1]) fix(C, [line([[0.965 * s, 0.03], [0.965 * s, 0.25], [0.965 * s, 0.5], [0.965 * s, 0.72]], 0.02)]);
  if (fine.q) { const h0 = 0.46; fix(C, [line([[-0.3, h0 + 0.09], [0, h0 + 0.1], [0.3, h0 + 0.09]], 0.013), line([[-0.3, h0 + 0.055], [-0.36, h0 - 0.09], [-0.19, h0], [-0.12, h0 - 0.12], [0, h0 - 0.01], [0.12, h0 - 0.12], [0.19, h0], [0.36, h0 - 0.09], [0.3, h0 + 0.055], [0, h0 + 0.065], [-0.3, h0 + 0.055]], 0.01), ...[0, 1, 2].map(i => line(Array.from({ length: 9 }, (_, j): [number, number] => [(j / 8 - 0.5) * (0.62 - i * 0.12), h0 + 0.15 + i * 0.042 + (j % 2 ? 0.012 : -0.012)]), 0.007))]); }
  // Wurzeln kriechen vom Saum herauf, an ihnen sitzen Pilze und Moorlichter
  const climb = (l: [number, number][], r: number, k: number) => fix(C, [root(l.map(([x, h]) => face(x, h, 0.014).p), r, k, 7, l.length * 4)]);
  climb([[-0.62, 0.93], [-0.56, 0.74], [-0.66, 0.56], [-0.52, 0.4], [-0.58, 0.24], [-0.44, 0.12]], 0.03, 2); climb([[-0.6, 0.62], [-0.42, 0.54], [-0.3, 0.6]], 0.018, 3); climb([[0.5, 0.95], [0.6, 0.76], [0.48, 0.62], [0.62, 0.46], [0.72, 0.3]], 0.03, 4); climb([[0.52, 0.66], [0.32, 0.6], [0.2, 0.66]], 0.017, 5); climb([[0.02, 0.98], [-0.06, 0.8], [0.05, 0.66]], 0.024, 6);
  const L: [number, number, number][] = [[-0.55, 0.38, 0.026], [0.64, 0.44, 0.024], [-0.3, 0.62, 0.02], [0.21, 0.67, 0.022], [0.06, 0.8, 0.018], [-0.7, 0.72, 0.018]]; L.forEach(([x, h, r], i) => { if (fine.q || i < 3) fix(C, lamp(face(x, h, 0.035).p, r)); });
  ([[-0.62, 0.52, 0.026], [-0.52, 0.55, 0.02], [0.56, 0.6, 0.027], [0.68, 0.57, 0.019], [-0.46, 0.2, 0.024], [-0.56, 0.17, 0.018], [0.7, 0.24, 0.024], [0.1, 0.74, 0.02]] as const).forEach(([x, h, r], i) => { if (fine.q || i % 3 === 0) fix(C, shroom(face(x, h, 0.004), r, i + 20, i % 3 !== 1)); });
  // Moospolster oben, Schilf und Algen am Saum
  const q = chance(33), k = thick(); for (let i = 0; i < some(70); i++) { const x = q() * 1.9 - 0.95, h = 0.02 + 0.12 * q() ** 2, s = face(x, h, -0.002); fix(C, [blade(s.p, unit(go(s.n, [0, -1, 0], 1.6)), 0.15, 0.011 * k, i % 4 ? MOSS : WEED, [0, -1, 0], i)]); }
  for (let i = 0; i < some(64); i++) { const u = (i + q()) / some(64), h = long(u) * (0.8 + 0.18 * q()), s = face(u * 2 - 1, h, 0.004), reed = i % 3 === 0; fix(C, [blade(s.p, unit(go([0, -1, 0], s.n, reed ? 0.7 : 0.3)), reed ? 0.2 : 0.17, (reed ? 0.011 : 0.022) * k, reed ? REED : i % 3 === 1 ? WEED : MOSS, [0, -0.6, 0], i + 90, reed ? 'skin1' : 'skin2')]); }
  // Schliessen: zwei Goldscheiben am Hals
  for (const s of [1, -1]) { const p = face(0.93 * s, 0.03, 0.02); fix(C, [['metal', upon(turned([[0.05, -0.01, RUST], [0.06, 0.004, GOLD], [0.055, 0.016, tone(GOLD, 1.2)], [0.035, 0.014, RUST], [0.022, 0.026, tone(GOLD, 1.2)], [0.001, 0.03, GOLD]], 18), p.p, p.n)]]); }
}

// ---------- Gewand ----------
/** Umriss des Gewands. `a` ist der Winkel, 0 vorn. `h` von 0 am Gürtel bis 1 am Saum. Unten ist es so weit, dass die Beine Platz haben. */
const gown = (a: number, h: number, up = 0): V3 => { const w = 0.012 + 0.03 * h, f = w * Math.cos(a * 13 + 0.8 * Math.sin(a * 2 + h * 2)), g = h ** 0.72; return [Math.cos(a) * (0.235 + 0.3 * g + f + up), 0.87 - 0.62 * h, Math.sin(a) * (0.31 + 0.22 * g + f + up)]; };
const drape = (a: number, h: number, up = 0): Spot => { const p = gown(a, h, up), n = unit([Math.cos(a), 0.3, Math.sin(a)]); return { p, n }; };
function robe(B: Add) {
  const n = ragged(16, 7, true), us = n.cols([2, 3, 5, 8][fine.q]), long = (u: number) => 0.78 + 0.24 * n.drop(u), m = cut(14, 4), vs = [...steps(m), ...steps(Math.max(2, m >> 1)).slice(1).map(v => 1 + v)];
  fix(B, [['skin1', grid(us, vs, (u, v) => gown(-u * Math.PI * 2, (v > 1 ? 2 - v : v) * long(u), v > 1 ? -0.014 : 0), (u, v, p) => { const h = (v > 1 ? 2 - v : v) * long(u), a = -u * Math.PI * 2, w = Math.cos(a * 13 + 0.8 * Math.sin(a * 2 + h * 2)); return rgb(blend(blend(PLUM, MUD, 0.9 * soft(0.5, 1.02, h + 0.14 * mist(p, 10))), MOSS[1], 0.45 * soft(0.35, 0.8, mist(p, 8, 6)) * h), (0.72 + 0.34 * w) * (v > 1 ? 0.45 : 1)); }, true)]]);
  // Wappenrock vorn: rot mit Goldrand
  const t = ragged(4, 9), ts = t.cols([1, 2, 4, 6][fine.q]), wide = 0.42, tl = (u: number) => 0.8 + 0.2 * t.drop(u), ap = (u: number, v: number, up = 0) => { const a = (u * 2 - 1) * wide * (1 - 0.25 * v), p = gown(a, v * tl(u)); const q = 0.235 + 0.3 * (v * tl(u)) ** 0.72 + 0.05 + up; return [Math.cos(a) * q, p[1], Math.sin(a) * (q + 0.06)] as V3; };
  fix(B, [['skin1', grid(ts, steps(cut(12, 4)), (u, v) => ap(u, v), (u, v, p) => rgb(blend(tone(RED, 0.55), MUD, 0.9 * soft(0.5, 1.05, v + 0.16 * mist(p, 12))), 0.85 + 0.15 * mist(p, 20) - 0.2 * Math.abs(Math.sin(u * 9)) * v))]]);
  for (const u of [0.05, 0.95]) fix(B, [['metal', strap(steps(cut(12, 5)).map(v => ({ p: ap(u, v * 0.92, 0.004), n: unit([1, 0.3, u - 0.5]) })), 0.014, 0.007, p => patina(GOLD, p, 0.9))]]);
  // Hüftplatten: vergoldetes Eisen, an der Seite übereinander
  for (const s of [1, -1]) for (const [a0, w, y0, l] of [[2.35, 0.34, 0.02, 0.4], [1.62, 0.4, 0.02, 0.5], [0.9, 0.34, 0.02, 0.42]] as const) fix(B, [['metal', grid(steps(cut(11, 4)), [0, 0.04, 0.3, 0.34, 0.6, 0.64, 0.92, 0.98, 1], (u, v) => { const x = u * 2 - 1, a = (a0 + x * w) * s, h = y0 + v * l * (1 - 0.3 * x * x), g = h ** 0.72, r = 0.04 + 0.024 * (1 - x * x) + (v > 0.33 && v < 0.62 ? -0.006 : 0) - (v > 0.99 ? 0.02 : 0); return [Math.cos(a) * (0.235 + 0.3 * g + r + 0.02), 0.87 - 0.62 * h, Math.sin(a) * (0.31 + 0.22 * g + r + 0.02)]; }, (u, v, p) => patina(v > 0.9 || u < 0.08 || u > 0.92 ? GOLD : blend(IRON, GOLD, 0.35), p, v === 0.34 || v === 0.64 ? 0.45 : 0.9))]].map(([k, g]) => [k as Mat, s < 0 ? back(g as THREE.BufferGeometry) : g] as Part));
  // Gürtel mit Schnalle
  const belt: [number, number, number][] = [[-0.03, 0.8, 0.4], [0.03, 0.8, 0.7], [0.046, 0.812, 1.1], [0.046, 0.826, 1], [0.034, 0.834, 0.5], [0.036, 0.876, 0.9], [0.048, 0.884, 1.1], [0.046, 0.9, 1], [0.02, 0.91, 0.6], [-0.05, 0.905, 0.35]]; fix(B, [['metal', grid(round(cut(48, 12)), belt.map((_, i) => i), (u, v) => { const a = -u * Math.PI * 2; return [Math.cos(a) * (0.25 + belt[v][0]), belt[v][1], Math.sin(a) * (0.325 + belt[v][0])]; }, (_, v, p) => patina(GOLD, p, belt[v][2] * 0.85), true)]]);
  const at: V3 = [0.33, 0.853, 0]; fix(B, [['metal', upon(turned([[0.075, 0, RUST], [0.092, 0.006, GOLD], [0.09, 0.02, tone(GOLD, 1.2)], [0.07, 0.026, tone(GOLD, 1.1)], [0.06, 0.014, RUST], [0.044, 0.016, RUST]], 26), at, [1, 0, 0])], ['skin2', upon(dye(new THREE.SphereGeometry(0.05, cut(16, 7), cut(10, 5)), () => rgb(0x2c8c6c)).scale(1, 0.55, 1), go(at, [1, 0, 0], 0.012), [1, 0, 0]), 1.6]]);
  // Schwarze Wurzeln steigen aus dem Saum zur offenen Flanke
  for (const [l, r, k] of [[[[-0.62, 1.0], [-0.5, 0.75], [-0.66, 0.5], [-0.52, 0.28], [-0.6, 0.05], [-0.62, -0.06]], 0.028, 3], [[[-1.2, 0.9], [-1.0, 0.68], [-0.95, 0.45], [-0.72, 0.3]], 0.02, 5], [[[0.62, 0.98], [0.55, 0.78], [0.66, 0.6]], 0.022, 7]] as [[number, number][], number, number][]) fix(B, [root(l.map(([a, h]) => { const p = gown(a, Math.max(0, h), 0.055); return [p[0], h < 0 ? 0.92 : p[1], p[2]] as V3; }), r, k, 8, l.length * 4)]);
  const q = chance(5), kk = thick(); for (let i = 0; i < some(46); i++) { const u = (i + q()) / some(46), h = long(u) * (0.84 + 0.14 * q()), s = drape(-u * Math.PI * 2, h, 0.004); fix(B, [blade(s.p, unit(go([0, -1, 0], s.n, 0.3)), 0.12, (i % 3 ? 0.02 : 0.01) * kk, i % 3 === 0 ? REED : i % 3 === 1 ? WEED : MOSS, [0, -0.5, 0], i + 40)]); }
}
/** Dreht die Flächen eines Netzes um, wenn es von der falschen Seite gebaut ist. */
function back(g: THREE.BufferGeometry) { const I = g.index!; for (let i = 0; i < I.count; i += 3) { const t = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, t); } g.computeVertexNormals(); return g; }

// ---------- Glieder ----------
/** Bein: Gelenke und Längen sind dieselben wie bei `Build.leg`. Man sieht fast nur die Beinschiene und den Fuss mit Schwimmhäuten. */
function leg(b: Build, name: string, s: number, phase: number) {
  const x = 0, y = 0.5, z = 0.28 * s, r = 0.19, l = (y - r * 0.6) * 0.545, up = b.part(name, [x, y, z], ''), low = b.part(name + 'k', [x, y - l, z], name), f = b.part(name + 'f', [x, y - 2 * l, z], name + 'k'), Y = y - 2 * l; b.legs.push({ name, x, y, z, r, phase, bend: 1 });
  fix(up, [['skin1', cord([[x, y + 0.05, z * 0.9], [x, y - l * 0.4, z], [x, y - l * 1.12, z]], [0.1, 0.105, 0.085], [DARK, blend(SKIN, DARK, 0.6)], 14, 7)]]);
  fix(low, [['skin1', cord([[x, y - l * 0.85, z], [x + 0.005, y - l * 1.2, z], [x - 0.008, y - l * 1.6, z], [x, y - l * 2.1, z]], [0.08, 0.092, 0.08, 0.07], [blend(SKIN, DARK, 0.6), SKIN], 14, 8)], ['metal', turned(([[0.075, -0.1, RUST], [0.105, -0.1, GOLD], [0.112, -0.088, tone(GOLD, 1.1)], [0.104, -0.076, tone(IRON, 0.6)], [0.106, 0, IRON], [0.112, 0.05, IRON], [0.12, 0.06, GOLD], [0.122, 0.078, GOLD], [0.08, 0.082, RUST]] as [number, number, number][]), 24, 0.02).translate(x, y - l * 1.52, z)]]);
  fix(f, [['skin1', form({ from: [0.05, -0.02, 0], far: 0.5, seg: seg(20, 26), skin: SKIN, rough: 0.01, blobs: [{ at: [0, 0.015, 0], r: [0.1, 0.085, 0.085], one: true }, { at: [0.12, -0.025, 0], r: [0.12, 0.042, 0.105], k: 0.06, one: true }, { at: [-0.06, -0.03, 0], r: [0.055, 0.05, 0.06], k: 0.04, one: true }, ...[-1, -0.33, 0.33, 1].map((q): Blob => ({ at: [0.19 - 0.02 * q * q, -0.018, q * 0.09], r: [0.1, 0.027, 0.024], k: 0.03, one: true, ry: -q * 0.28 }))], paint: [{ at: [0.27, -0.03, 0], r: 0.13, c: DARK, a: 0.8, one: true }, { at: [0, -0.07, 0], r: 0.14, c: MUD, a: 0.8, one: true }, { at: [0.12, 0.02, 0], r: 0.08, c: PALE, a: 0.4, one: true }] }, 5).geo.translate(x, Y, z)], ...[-1, -0.33, 0.33, 1].map((q): Part => ['skin', cord([[x + 0.255 - 0.02 * q * q, Y - 0.008, z + q * 0.112], [x + 0.29 - 0.02 * q * q, Y - 0.012, z + q * 0.123], [x + 0.325 - 0.02 * q * q, Y - 0.048, z + q * 0.13]], [0.016, 0.017, 0.003], NAIL, 7, 5, 0.7)])]);
}
/** Lage der Faust und Richtung des Zepters: nach vorn und aussen geneigt, damit es weder Mantel noch Gesicht berührt. */
const FIST: V3 = [0.27, 0.74, 0.82], STAFF: V3 = [0.17, 1, 0.35], ELBOW: V3 = [-0.07, 0.86, 0.75], GRIP = place(FIST, sub(FIST, ELBOW), STAFF);
function arms(b: Build) {
  for (const s of [1, -1]) {
    const add = b.part(s > 0 ? 'armR' : 'armL', [0, 1.14, s * 0.6], 'chest'), put = (p: Part[], m?: THREE.Matrix4) => fix(add, p, m, s < 0), right = s > 0, W: V3 = right ? go(FIST, sub(FIST, ELBOW), -0.17) : [0.12, 0.66, 0.79];
    // Dürrer Arm mit Sehnen, darüber ein zerrissener Ärmel
    put([['skin1', cord([[-0.02, 1.2, 0.42], [-0.02, 1.2, 0.56], [-0.04, 1.06, 0.68], ELBOW, go(ELBOW, sub(W, ELBOW), 0.45), W], [0.14, 0.15, 0.115, 0.095, 0.092, 0.06], [DARK, SKIN, SKIN, blend(SKIN, DARK, 0.35), SKIN, blend(SKIN, DARK, 0.3)], 18, 22)]]);
    const r = ragged(8, 12 + s, true), us = r.cols([1, 2, 4, 6][fine.q]), ax = (h: number): V3 => [-0.03 - 0.045 * h, 1.18 - 0.3 * h, 0.6 + 0.145 * h ** 0.8]; put([['skin1', grid(us, [...steps(cut(9, 3)), 1.5, 2], (u, v) => { const inn = v > 1, w = inn ? 2 - v : v, h = w * (0.8 + 0.42 * r.drop(u)), a = -u * Math.PI * 2, R0 = 0.16 + 0.02 * h + 0.012 * Math.cos(a * 7 + h * 2) * h - (inn ? 0.012 : 0), c = ax(h); return [c[0] + Math.cos(a) * R0, c[1], c[2] + Math.sin(a) * R0]; }, (u, v, p) => rgb(blend(PLUM, MUD, 0.8 * soft(0.5, 1.1, v)), (0.75 + 0.3 * Math.cos(u * 44)) * (v > 1 ? 0.45 : 1) * (1 + 0.15 * mist(p, 18))), true)]]);
    // Armschiene
    const d = unit(sub(W, ELBOW)), A = place(go(ELBOW, sub(W, ELBOW), 0.52), [0, 0, 1], [-d[0], -d[1], -d[2]]); put([['metal', turned([[0.06, -0.075, RUST], [0.082, -0.077, GOLD], [0.088, -0.064, tone(GOLD, 1.1)], [0.08, -0.054, tone(IRON, 0.5)], [0.095, 0.0, blend(IRON, GOLD, 0.4)], [0.108, 0.05, blend(IRON, GOLD, 0.4)], [0.116, 0.06, GOLD], [0.118, 0.078, GOLD], [0.08, 0.08, RUST]], 24, 0.02)]], A);
    pauldron(put, s);
    if (right) { put(fist(), GRIP.clone().multiply(new THREE.Matrix4().makeScale(0.92, 0.92, 0.92))); put(sceptre(), GRIP); } else put(claw(), place(W, [0.3, -1, 0.06], [1, 0.3, 0.1]));
  }
}
/** Schulterstück: goldene Schale mit eisernen Dornen wie früher, vom Moos überwachsen. */
function pauldron(put: (p: Part[], m?: THREE.Matrix4) => void, s: number) {
  const M = place([0, 1.225, 0.635], [1, 0, 0], [0, 0.86, 0.5]).multiply(new THREE.Matrix4().makeScale(1.22, 1.3, 1.22)), I = blend(IRON, CROWN, 0.85), prof = (r: number, h: number, y: number): [number, number, number][] => [[r * 0.75, y + 0.01, RUST], [r * 1.0, y - 0.02, GOLD], [r * 1.05, y - 0.006, tone(GOLD, 1.15)], [r * 1.02, y + 0.016, GOLD], [r * 0.98, y + 0.02, tone(I, 0.4)], [r * 0.95, y + 0.04, I], [r * 0.86, y + h * 0.52, I], [r * 0.68, y + h * 0.77, I], [r * 0.42, y + h * 0.94, tone(I, 1.1)], [0.001, y + h, tone(I, 1.15)]];
  put([['metal', turned(prof(0.235, 0.16, 0), 34, 0.03, true, 0.7)], ['metal', turned(prof(0.2, 0.14, -0.075).slice(0, 6), 32, 0.03).translate(0, 0, 0.045)]], M);
  const o = (a: number, e: number): Spot => { const r = 0.235 * Math.cos(e) ** 0.8; return { p: [Math.cos(a) * r, 0.01 + 0.145 * Math.sin(e), Math.sin(a) * r], n: unit([Math.cos(a) * Math.cos(e), Math.sin(e) * 1.2, Math.sin(a) * Math.cos(e)]) }; };
  // Getriebene Rippen laufen vom Rand zur Kuppe, zwischen ihnen sitzen die Dornen
  for (const a of [-0.35, 0.96, 2.18, 3.5]) put([['metal', strap(steps(cut(9, 4), 0.12, 1.5).map(e => { const q = o(a, e); return { p: go(q.p, q.n, 0.002), n: q.n }; }), v => 0.022 * (1 - 0.6 * v), 0.012, p => patina(CROWN, p, 1.05, 1, 0.6))]], M);
  for (const [a, e, l] of [[0.35, 0.62, 0.15], [1.57, 0.72, 0.2], [2.8, 0.62, 0.15]] as const) { const q = o(a, e), up = unit(go(q.n, [0, 1, 0], 0.5)); put([['metal', cord([go(q.p, q.n, -0.02), go(q.p, q.n, l * 0.25), go(go(q.p, q.n, l * 0.6), up, 0.02), go(go(q.p, q.n, l * 0.8), up, l * 0.35)], [0.044, 0.034, 0.02, 0.002], [RUST, IRON, 0xa0a8b0], 9, 7)]], M); }
  const k = thick(), q = chance(s + 4); for (let i = 0; i < some(38); i++) { const a = 3.4 + q() * 2.6, w = o(a, 0.5 + 0.95 * q()); put([blade(w.p, unit(go(w.n, [Math.cos(a), 0, Math.sin(a)], 0.8)), 0.09, 0.016 * k, i % 4 ? MOSS : WEED, [0, -0.5, 0], i)], M); }
  if (fine.q) for (const [a, e, r] of [[4.4, 0.8, 0.027], [4.9, 1.0, 0.019], [5.5, 0.8, 0.022]]) put(shroom(o(a, e), r, Math.round(a * 9)), M);
}
/** Knochige Faust um die Y-Achse. `x` zeigt vom Unterarm weg. */
function fist(): Part[] {
  const l: Part[] = [], Y = [-0.084, -0.028, 0.028, 0.082], lump = (at: V3, r: V3, k: number): Blob => ({ at, r, k, one: true }), c = blend(SKIN, DARK, 0.35);
  l.push(['skin1', form({ from: [-0.06, 0, 0.045], far: 0.3, seg: seg(18, 22), skin: c, rough: 0.012, blobs: [lump([-0.095, 0, 0.012], [0.075, 0.085, 0.066], 0.04), lump([-0.01, 0, 0.074], [0.085, 0.108, 0.036], 0.05), lump([-0.065, 0.07, -0.04], [0.06, 0.05, 0.042], 0.04), ...Y.map(y => lump([0.05, y, 0.078], [0.03, 0.022, 0.028], 0.02))], paint: Y.map((y): Stain => ({ at: [0.06, y, 0.1], r: 0.03, c: PALE, a: 0.7, one: true })) }, 7).geo]);
  Y.forEach((y, i) => { const w = (a: number, q = 0.074): V3 => [Math.cos((a / 180) * Math.PI) * q, y, Math.sin((a / 180) * Math.PI) * q], r = [0.023, 0.025, 0.025, 0.023][i]; l.push(['skin1', cord([80, 45, 5, -40, -85, -125].map(a => w(a)), [r, r * 1.2, r * 0.85, r * 1.15, r * 0.8, r * 0.55], [c, PALE, SKIN, blend(SKIN, DARK, 0.5)], 9, 11)], ['skin', cord([w(-108, 0.09), w(-128, 0.088), w(-155, 0.075)], [0.015, 0.015, 0.003], NAIL, 6, 4)]); });
  l.push(['skin1', cord([[-0.075, 0.08, -0.04], [-0.02, 0.112, -0.075], [0.035, 0.114, -0.086], [0.085, 0.095, -0.066]], [0.032, 0.03, 0.03, 0.016], [c, PALE, SKIN], 9, 9)], ['skin', cord([[0.06, 0.112, -0.1], [0.09, 0.1, -0.082], [0.115, 0.08, -0.055]], [0.015, 0.015, 0.003], NAIL, 6, 4)]); return l;
}
/** Offene linke Hand mit langen Krallen. `x` zeigt zu den Fingern, `y` zum Daumen, die Finger krümmen sich nach innen. */
function claw(): Part[] {
  const c = blend(SKIN, DARK, 0.25), l: Part[] = [['skin1', form({ from: [0.05, 0, 0], far: 0.3, seg: seg(16, 20), skin: c, rough: 0.012, blobs: [{ at: [0.0, 0, 0], r: [0.06, 0.042, 0.036], one: true }, { at: [0.075, 0, 0.004], r: [0.07, 0.07, 0.03], k: 0.05, one: true }, { at: [0.05, 0.05, -0.02], r: [0.055, 0.032, 0.028], k: 0.04, one: true }, { at: [0.07, 0, -0.045], r: [0.045, 0.045, 0.025], k: 0.03, cut: true, one: true }], paint: [{ at: [0.13, 0, 0.03], r: 0.06, c: PALE, a: 0.6, one: true }] }, 7).geo]];
  [-0.055, -0.019, 0.019, 0.055].forEach((y, i) => { const k = [0.82, 1, 1.05, 0.95][i], P = (x: number, z: number): V3 => [0.12 + x * k, y * (1 + x * 3.2), z]; l.push(['skin1', cord([P(-0.02, 0.005), P(0.05, 0.022), P(0.11, 0.004), P(0.15, -0.045)], [0.02, 0.023, 0.018, 0.021, 0.014, 0.011], [c, PALE, SKIN, blend(SKIN, DARK, 0.5)], 9, 11)], ['skin', cord([P(0.14, -0.026), P(0.17, -0.062), P(0.175, -0.115)], [0.012, 0.0125, 0.002], NAIL, 6, 5)]); });
  l.push(['skin1', cord([[0.03, 0.055, -0.01], [0.075, 0.1, -0.03], [0.12, 0.115, -0.06]], [0.024, 0.024, 0.02, 0.012], [c, PALE, SKIN], 9, 8)], ['skin', cord([[0.11, 0.118, -0.05], [0.14, 0.12, -0.08], [0.15, 0.11, -0.12]], [0.012, 0.012, 0.002], NAIL, 6, 4)]); return l;
}
/** Das Zepter, den Schaft entlang gebaut, Nullpunkt ist die Faust: Mooreiche und Eisen, oben ein Käfig aus Wurzeln und Klingen, in dem ein Moorlicht brennt. */
function sceptre(): Part[] {
  const l: Part[] = [], T = 1.12, r = (y: number) => 0.042 + 0.012 * soft(0.2, 0.9, y) + 0.006 * Math.sin(y * 21), wind = (a: number, y: number) => 0.006 * soft(0.1, 0.25, Math.abs(y)) * Math.cos(a * 3 + y * 17);
  l.push(['skin1', grid(round(cut(18, 6)), steps(cut(34, 9), -0.42, T + 0.05), (u, y) => { const a = u * Math.PI * 2, q = r(y) + wind(a, y); return [Math.cos(a) * q + 0.012 * Math.sin(y * 6), y, -Math.sin(a) * q]; }, (u, y, p) => rgb(blend(0x3a2a22, 0x7a5c40, 0.5 + 60 * wind(u * Math.PI * 2, y)), 0.95 + 0.25 * mist(p, 22)), true)]);
  const cuff = (y: number, h: number, q: number, c = GOLD) => l.push(['metal', turned([[q * 0.7, y - h, RUST], [q, y - h, c], [q * 1.12, y - h * 0.75, tone(c, 1.15)], [q * 1.02, y - h * 0.4, tone(c, 0.7)], [q * 1.02, y + h * 0.4, c], [q * 1.12, y + h * 0.75, tone(c, 1.15)], [q, y + h, c], [q * 0.7, y + h, RUST]], 20, 0.02).translate(0.012 * Math.sin(y * 6), 0, 0)]);
  cuff(0.2, 0.026, 0.05); cuff(0.62, 0.03, 0.055); cuff(T - 0.08, 0.05, 0.068); cuff(-0.2, 0.024, 0.046); l.push(['metal', cord([[0, -0.36, 0], [0, -0.41, 0], [0, -0.47, 0], [0, -0.56, 0]], [0.04, 0.052, 0.034, 0.003], [RUST, IRON, 0x9aa2ac], 11, 7)]);
  // Käfig: Wurzeln drehen sich ums Licht, vier Eisenklingen stehen nach aussen
  const N = T + 0.2; l.push(...lamp([0, N, 0], 0.075)); for (let i = 0; i < 5; i++) { const P = (a: number, q: number, y: number): V3 => { const t = a + (i / 5) * Math.PI * 2; return [Math.cos(t) * q, y, Math.sin(t) * q]; }; l.push(root([P(-0.5, 0.03, T - 0.1), P(-0.2, 0.075, T + 0.03), P(0.2, 0.135, T + 0.15), P(0.6, 0.13, T + 0.27), P(1.0, 0.07, T + 0.38), P(1.5, 0.05, T + 0.48), P(1.7, 0.1, T + 0.58)], 0.026, i + 2, 8, 18)); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4, d: V3 = [Math.cos(a), 0, Math.sin(a)], w: V3 = [-Math.sin(a), 0, Math.cos(a)], S: [number, number, number][] = [[0.055, 0.03, T - 0.06], [0.06, 0.16, T - 0.02], [0.115, 0.25, T + 0.06], [0.15, 0.285, T + 0.16], [0.15, 0.255, T + 0.26], [0.125, 0.225, T + 0.33], [0.1, 0.2, T + 0.42], [0.09, 0.1, T + 0.5]];
    l.push(['metal', grid([0, 1, 2, 3, 4, 5], S.map((_, j) => j), (u, j) => { const [x0, x1, y] = S[j], X = [x0, (x0 + x1) / 2, x1, x1, (x0 + x1) / 2, x0][u], h = [1, 1, 0.1, -0.1, -1, -1][u] * 0.012; return go(go([0, y, 0], d, X), w, h); }, (u, _, p) => patina(IRON, p, u === 2 || u === 3 ? 1.6 : 0.85), true)]); }
  // Ein Rest vom Ring, der die Klingen hält, und Algen, die am Schaft kleben
  l.push(['metal', dye(new THREE.TorusGeometry(0.15, 0.013, cut(8, 4), cut(34, 12)).rotateX(Math.PI / 2), p => patina(GOLD, p)).translate(0, T + 0.1, 0)]);
  for (let i = 0; i < some(9); i++) { const a = i * 2.4, y = T - 0.05 - (i % 3) * 0.05, d: V3 = [Math.cos(a), 0, Math.sin(a)]; l.push(blade(go([0, y, 0], d, 0.055), unit(go(d, [0, -1, 0], 1.6)), 0.24, 0.016 * thick(), i % 2 ? WEED : MOSS, [0, -1, 0], i)); } return l;
}

function draw(): Draw {
  const b = new Build(); torso(b); head(b); arms(b); leg(b, 'legR', 1, 0); leg(b, 'legL', -1, Math.PI);
  return { b, h: 2.45, hipY: 0.52, gait: G({ reach: 0.31, stand: 0.64, lift: 0.13, bob: 0.035, lean: 0.07, roll: 0.13, sway: 0.08, twist: 0.17 }) };
}
/** Der neue Moorkönig. Es gibt ihn nur einmal, darum auch nur in einer Fassung. */
export const MOORKOENIG: Entwurf = { names: ['Ertrunkener'], from: [15], grown: [1], model: models('king', draw) };
