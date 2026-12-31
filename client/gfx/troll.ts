// Entwurf für den neuen Troll: ein alter, schwerer Bewohner von Sumpf und Fels. Bucklig, mit Armen bis fast an den Boden, Hängebauch, tief sitzendem Kopf und Knollennase.
// Er trägt nichts Gemachtes: Auf ihm wächst, was sich in hundert Jahren absetzt. Von oben sieht man darum vor allem Moos, Steine und Pilze.
// Drei Fassungen: Moostroll (Welle 5), Steintroll (Welle 7), Uralter (Welle 11).
// Er hat dieselben Gelenke wie der bisherige Troll in `creeps.ts`, darum läuft er mit demselben Gang. Im Spiel steht er noch nicht.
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
import type { Add, Entwurf, Tier } from './brut.ts';

/** `bulk`: Breite des Rumpfs, `limb`: Dicke der Glieder. `moss`: wie weit das Moos reicht, `cover`: seine Farben von tief bis hell. `tusk`: Länge der Hauer. */
interface Look { skin: number; dark: number; pale: number; nose: number; bulk: number; limb: number; moss: number; cover: number[]; tuft: number[]; tusk: number; brow: number; eye: Partial<Eye> }
const LOOK: Record<Tier, Look> = {
  1: { skin: 0x46a870, dark: 0x25684c, pale: 0xa4d690, nose: 0x8cae78, bulk: 0.9, limb: 0.86, moss: 0.05, cover: [0x4a6a1c, 0x86a432, 0xb4cc58], tuft: [0x6a2c12, 0xc4561e, 0xec8a3a], tusk: 0.26, brow: 0.9, eye: { iris: 0xf0a020, white: 0xe0d0a4, wide: 0.8, pupil: 0.42, glow: 0, up: 0.6, low: 0.42 } },
  2: { skin: 0x3a8c64, dark: 0x1f5444, pale: 0x8cbc88, nose: 0x7c9470, bulk: 1.03, limb: 1.02, moss: 0.3, cover: [0x3e5c1a, 0x76942e, 0xa6bc50], tuft: [0x5a2410, 0xa8481c, 0xd8742e], tusk: 0.38, brow: 1.1, eye: { iris: 0xf09418, white: 0xd0bc90, wide: 0.76, pupil: 0.38, glow: 0, up: 0.52, low: 0.4 } },
  3: { skin: 0x34745a, dark: 0x1a4238, pale: 0x80a27c, nose: 0x84886a, bulk: 1.14, limb: 1.14, moss: 0.55, cover: [0x36501a, 0x6a8428, 0x9cae48], tuft: [0x4a5a24, 0x8a9a44, 0xb8c070], tusk: 0.48, brow: 1.28, eye: { iris: 0xffa628, white: 0xb89c6c, wide: 0.78, pupil: 0.36, glow: 1, up: 0.46, low: 0.38 } },
};
const TUSK = [0x7a6242, 0xd0bc8c, 0xeadcb4], BARK = [0x3a2a1c, 0x6a4e34, 0x8e7250], STONE = 0x9a9672, CAP = 0xd8641e, NAIL = [0x4a3c2c, 0x9a8a68, 0xc4b48c];

// ---------- Rechnen ----------
const go = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), rgb = (c: number): V3 => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; };
const chance = (seed: number) => { let s = seed * 7919 + 3; return () => (s = (s * 16807) % 2147483647) / 2147483647; }, soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, some = (n: number) => Math.max(2, Math.round(n * [0.3, 0.6, 1, 1.5][fine.q]));
/** Weiches Rauschen, das keine Richtung bevorzugt. */
const mist = (p: V3, f: number, s = 0) => (Math.sin(p[0] * f + s + 1.7 * Math.sin(p[1] * f * 0.8 + s)) + Math.sin(p[1] * f * 1.1 + 2 + 1.5 * Math.sin(p[2] * f * 0.9 + s)) + Math.sin(p[2] * f * 0.95 + 4 + 1.6 * Math.sin(p[0] * f * 0.7 + s))) / 3;
/** Hautwülste: breite Rollen mit engen Falten dazwischen. 0 in der Falte, 1 auf der Rolle. Ist die Feinheit klein, bleibt die Haut glatt. */
const rolls = (x: number) => Math.min(1, Math.abs(Math.sin(x)) * 1.25) ** 0.55, DEEP = () => [0, 0.5, 1, 1][fine.q];

/** Formt einen Körperteil in Grösse 1 und verkleinert ihn dann: So stimmen Poren und Schatten auch an kleinen Teilen. */
function form(o: Shape3, Z: number): Pick<Flesh, 'geo' | 'hit'> { const b = (v: V3): V3 => [v[0] * Z, v[1] * Z, v[2] * Z], f = flesh({ ...o, from: b(o.from ?? O), far: (o.far ?? 0.7) * Z, blobs: o.blobs.map(q => ({ ...q, at: b(q.at), r: b(q.r), k: (q.k ?? 0.04) * Z })), paint: (o.paint ?? []).map(q => ({ ...q, at: b(q.at), r: q.r * Z })) }); f.geo.scale(1 / Z, 1 / Z, 1 / Z); return { geo: f.geo, hit: t => { const { p, n } = f.hit(b(t)); return { p: [p[0] / Z, p[1] / Z, p[2] / Z], n }; } }; }
/**
 * Hebt jede Ecke eines Netzes um `h` aus der Haut und rechnet ihre Richtung neu, darum bleibt es ohne Naht. `col` liefert Helligkeit oder eine neue Farbe.
 * Mit `cover` entsteht eine zweite Schicht: Wo `h` unter null liegt, taucht sie in die Haut, und was ganz darunter liegt, fällt weg.
 */
function swell(g0: THREE.BufferGeometry, h: (p: V3, n: V3) => number, col: (p: V3, h: number) => V3 | number, cover = false): THREE.BufferGeometry {
  const g = g0.clone(), A = g.attributes.position, N = g.attributes.normal, T = g.attributes.tint, H: number[] = [], e = 0.004;
  for (let i = 0; i < A.count; i++) {
    const p: V3 = [A.getX(i), A.getY(i), A.getZ(i)], n: V3 = [N.getX(i), N.getY(i), N.getZ(i)], d = h(p, n), D: V3 = [(h([p[0] + e, p[1], p[2]], n) - d) / e, (h([p[0], p[1] + e, p[2]], n) - d) / e, (h([p[0], p[1], p[2] + e], n) - d) / e], w = D[0] * n[0] + D[1] * n[1] + D[2] * n[2], m = unit([n[0] - (D[0] - n[0] * w), n[1] - (D[1] - n[1] * w), n[2] - (D[2] - n[2] * w)]), c = col(p, d);
    H.push(d); A.setXYZ(i, p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d); N.setXYZ(i, ...m); if (typeof c === 'number') T.setXYZ(i, T.getX(i) * c, T.getY(i) * c, T.getZ(i) * c); else T.setXYZ(i, ...c);
  }
  if (cover) { const X = g.index!, I: number[] = []; for (let i = 0; i < X.count; i += 3) { const v = [X.getX(i), X.getX(i + 1), X.getX(i + 2)]; if (v.some(q => H[q] > 0)) I.push(...v); } g.setIndex(I); }
  return g;
}
/** Moospolster auf einer Haut. `mask` über 0 heisst: Hier wächst es. */
const moss = (g: THREE.BufferGeometry, o: Look, thick: number, mask: (p: V3, n: V3) => number) => { const [a, b, c] = o.cover.map(rgb); return swell(g, (p, n) => { const m = mask(p, n); return m <= 0 ? Math.max(-0.012, m * 0.08) : thick * Math.min(1, m * 5) ** 0.6 * (0.72 + 0.28 * mist(p, 62) + 0.2 * mist(p, 24, 3)); }, (p, h) => { const k = Math.min(1, Math.max(0, h / thick)), v = 0.5 + 0.5 * mist(p, 31, 7); const e = go(go(a, go(b, a, -1), k), go(c, b, -1), k * v * 0.8), z = 0.8 + 0.3 * mist(p, 19, 11); return [e[0] * z, e[1] * z, e[2] * z]; }, true); };
/** Dreht die Y-Achse eines Teils in Richtung `n`, dazu `spin` um sie herum. */
const stand = (n: V3, spin = 0): V3 => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit(n))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin))); return [e.x, e.y, e.z]; };
/** Schlauch durch Punkte mit fester Teilung: `n` Ecken rundum, `m` Schritte. Die Feinheit ändert beide. */
const cord = (pts: V3[], rad: number[], c: number[], n: number, m: number, flat = 1) => tube(pts, rad, Math.max(3, Math.round(n * [0.5, 0.72, 1, 1.3][fine.q])), c, [1], flat, Math.max(2, Math.round(m * [0.4, 0.62, 1, 1.35][fine.q])));
const rope = (add: Add, m: Mat, pts: V3[], rad: number[], c: number[], n = 7, flat = 1, k = pts.length * 2) => set(add, m, cord(pts, rad, c, n, k, flat));
type Spot = { p: V3; n: V3 };

// ---------- Was auf ihm wächst ----------
/** Pilz mit gewölbtem Hut und hellen Tupfen. Der Stiel steckt tief im Moos und biegt sich zum Licht. */
function shroom(add: Add, s: Spot, r: number, c = CAP, seed = 1) {
  const q = chance(seed), up = unit(go(s.n, [(q() - 0.5) * 0.4, 0.9, (q() - 0.5) * 0.4], 1)), P = (u: number): V3 => go(go(s.p, s.n, Math.min(u, 0.6) * r), up, Math.max(0, u - 0.6) * r);
  rope(add, 'skin1', [P(-1), P(0.5), P(1.3), P(1.75)], [0.42 * r, 0.32 * r, 0.26 * r, 0.24 * r], [0xb09c74, 0xe0d0a8, 0xe8dab4], 7);
  set(add, 'skin', cord([P(1.52), P(1.5), P(1.66), P(1.95), P(2.2), P(2.34), P(2.37)], [0.2 * r, 0.96 * r, 1.04 * r, 0.9 * r, 0.6 * r, 0.24 * r, 0.01 * r], [0xc8a878, 0xc8a878, tone(c, 0.7), c, tone(c, 1.15), tone(c, 1.25)], 12, 9));
  if (fine.q > 1 && r > 0.031) for (let i = 0; i < 6; i++) { const a = i * 2.4 + seed, w = i ? 0.45 + (i % 3) * 0.17 : 0.12, sx = unit([up[1], -up[0], 0.001]), sz: V3 = [up[1] * sx[2] - up[2] * sx[1], up[2] * sx[0] - up[0] * sx[2], up[0] * sx[1] - up[1] * sx[0]], y = 1.62 + 0.75 * Math.sqrt(1 - Math.min(0.96, w * w)); add('skin1', new THREE.SphereGeometry(r * (0.13 - (i % 3) * 0.02), 6, 4), 0xe8dcc0, go(go(P(y - 0.03), sx, Math.cos(a) * w * r), sz, Math.sin(a) * w * r)); }
}
/** Baumpilz: eine Konsole, die waagrecht aus der Haut wächst, mit hellem Rand. */
function shelf(add: Add, s: Spot, r: number, c = 0xc06a2c) { const n = unit([s.n[0], 0, s.n[2]]), g = flesh({ seg: seg(10, 15), skin: c, rough: 0.012, blobs: [{ at: [0, 0, 0], r: [1, 0.24, 1.15], one: true }, { at: [-0.3, 0.12, 0], r: [0.7, 0.26, 0.7], k: 0.2, one: true }], paint: [{ at: [-0.3, 0.4, 0], r: 0.6, c: tone(c, 0.55), a: 0.8, one: true }, ...[-1, -0.5, 0, 0.5, 1].map((a): Stain => ({ at: [Math.cos(a) * 1.02, 0, Math.sin(a) * 1.15], r: 0.26, c: 0xf0d8a0, a: 0.95, one: true })), { at: [0.2, -0.4, 0], r: 0.7, c: 0xe0c898, a: 0.9, one: true }] }).geo; set(add, 'skin1', g, go(s.p, n, r * 0.22), [0, Math.atan2(-n[2], n[0]), 0], r); }
/** Feine Halme, die aus dem Moos stehen und seinen Umriss weich machen. `lay` legt sie in eine Richtung. */
function blades(add: Add, at: Spot[], len: number, w: number, c: number[], lay: V3, seed = 3) { const q = chance(seed); for (const s of at) { const l = len * (0.65 + q() * 0.7), d = unit([s.n[0] + (q() - 0.5) * 0.9, s.n[1] + (q() - 0.5) * 0.5, s.n[2] + (q() - 0.5) * 0.9]), a = go(s.p, s.n, -0.008), m = go(a, d, l * 0.6), e = go(go(a, d, l), lay, l * 0.55); set(add, 'skin1', tube([a, m, e], [w, w * 0.8, w * 0.08], 3, c, [1], 1, [1, 2, 2, 4][fine.q])); } }
/** Hängende Moosbärte: weiche, breite Strähnen. */
function drape(add: Add, at: V3, l: number, w: number, c: number[], out: V3, seed: number) { const q = chance(seed); rope(add, 'skin1', [go(at, out, -0.03), go([at[0], at[1] - l * 0.3, at[2]], out, 0.012), go([at[0] + (q() - 0.5) * 0.02, at[1] - l * 0.7, at[2] + (q() - 0.5) * 0.02], out, 0.012), go([at[0] + (q() - 0.5) * 0.04, at[1] - l, at[2] + (q() - 0.5) * 0.04], out, 0.004)], [w * 0.8, w, w * 0.8, w * 0.1], c, 5, 0.5, 5); }
/** Steinplatte: kantig, oben hell und mit Flechten, unten steckt sie in der Haut. */
const slab = (v: number): THREE.BufferGeometry => { const cut = (x: number, y: number, z: number, d: number): Blob => { const [a, b, c] = unit([x, y, z]), r = 5; return { at: [a * (d + r), b * (d + r), c * (d + r)], r: [r, r, r], k: 0.07, cut: true, one: true }; }; return flesh({ seg: seg(17, 20), skin: tone(STONE, 0.92 + v * 0.05), rough: 0.045, rock: true, blobs: [{ at: [0, 0, 0], r: [1.15, 1.25, 0.62], one: true }, cut(0.1, 0.1, 1, 0.3), cut(-0.06, 0.16, -1, 0.3), cut(0.25 - v * 0.3, 1, 0.1, 0.86), cut(1, 0.75 - v * 0.2, 0.1, 0.8), cut(-1, 0.5 + v * 0.3, 0, 0.82 + v * 0.05), cut(1, -0.25, 0, 0.8), cut(-1, -0.2, 0.1, 0.84)], paint: [{ at: [0, 0.95, 0], r: 0.55, c: 0xc8c49c, a: 0.75, one: true }, { at: [0.35, 0.35, 0.3], r: 0.3, c: 0xb4c070, a: 0.95 }, { at: [-0.35, 0.5 - v * 0.1, 0.3], r: 0.24, c: 0xd8943a, a: 0.9 }, { at: [0.05, 0.1, 0.3], r: 0.16, c: 0xd8943a, a: 0.8 }, { at: [0, -0.4, 0], r: 0.75, c: 0x4a5a34, a: 0.95, one: true }] }).geo; };

// ---------- Kopf ----------
/** Kopf in Kopfradien um seine Mitte. Er hängt vorn am Buckel, nicht oben drauf. */
const HEAD: V3 = [0.42, 0.93, 0], R = 0.2, EYE: V3 = [0.62, 0.2, 0.4], EYES = 0.225;
function skull(t: Tier, o: Look): Shape3 {
  const jaw = [0.94, 1.06, 1.16][t - 1], brow = o.brow, red = blend(o.nose, 0xc8604a, 0.5), B: Blob[] = [
    { at: [-0.12, 0.16, 0], r: [0.8, 0.64, 0.7], one: true }, { at: [-0.75, -0.02, 0], r: [0.7, 0.62, 0.62], k: 0.3, one: true },
    // Unterkiefer: breiter als der Schädel, schiebt sich vor
    { at: [0.22, -0.52, 0], r: [0.68, 0.36, 0.7 * jaw], k: 0.24, one: true }, { at: [0.66, -0.6, 0], r: [0.36, 0.22 * jaw, 0.5 * jaw], k: 0.16, one: true }, { at: [0.88, -0.5, 0], r: [0.18, 0.12, 0.4 * jaw], k: 0.1, one: true },
    { at: [0.62, -0.17, 0], r: [0.38, 0.2, 0.46], k: 0.16, one: true }, { at: [0.36, -0.14, 0.5], r: [0.28, 0.2, 0.2], k: 0.18, ry: 0.4 },
    // Nase: lang, mit Höcker, vorn eine schwere Knolle mit Flügeln
    { at: [0.8, 0.2, 0], r: [0.3, 0.18, 0.17], k: 0.16, one: true, rz: -0.25 }, { at: [1.1, 0.12, 0], r: [0.3, 0.17, 0.165], k: 0.12, one: true, rz: -0.3 }, { at: [1.42, -0.04, 0], r: [0.27, 0.24, 0.25], k: 0.14, one: true }, { at: [1.3, -0.12, 0.19], r: [0.16, 0.13, 0.11], k: 0.07 },
    // Schwere Braue. Aussen hängt sie, das macht den Blick müde
    { at: [0.62, 0.55, 0.3], r: [0.32, 0.15 * brow, 0.34], k: 0.13, rx: 0.26, ry: 0.3 }, { at: [0.68, 0.5, 0], r: [0.2, 0.13 * brow, 0.2], k: 0.14, one: true },
    { at: [0.94, 0.2, 0.52], r: [0.3, 0.2, 0.26], k: 0.12, cut: true },
    // Maul: ein breiter Spalt, die Winkel hängen ein wenig
    { at: [0.92, -0.36, 0], r: [0.5, 0.032 + t * 0.006, 0.42], k: 0.035, cut: true, one: true }, { at: [0.62, -0.385, 0.42], r: [0.32, 0.034, 0.2], k: 0.04, cut: true, rx: 0.3, ry: 0.35 },
    { at: [1.44, -0.25, 0.1], r: [0.09, 0.07, 0.055], k: 0.03, cut: true },
    // Tränensack und Falte von der Nase zum Mundwinkel, Stirnfalten
    { at: [0.72, -0.03, 0.44], r: [0.16, 0.055, 0.17], k: 0.05, rx: 0.15 }, { at: [0.78, -0.12, 0.38], r: [0.2, 0.024, 0.2], k: 0.05, cut: true, rx: 0.75 },
    ...[0, 1].map((i): Blob => ({ at: [0.52 - i * 0.16, 0.76 + i * 0.09, 0], r: [0.12, 0.022, 0.42], k: 0.05, cut: true, one: true, rz: 0.7 })), ...[0, 1].map((i): Blob => ({ at: [0.92 + i * 0.13, 0.36 - i * 0.05, 0], r: [0.02, 0.09, 0.16], k: 0.045, cut: true, one: true, rz: 0.3 })),
  ];
  const P: Stain[] = [
    { at: [0.7, -0.75, 0], r: 0.5, c: o.pale, a: 0.75, one: true }, { at: [0.75, -0.15, 0.25], r: 0.3, c: o.pale, a: 0.5 }, { at: [1.45, -0.02, 0], r: 0.42, c: red, a: 0.9, one: true }, { at: [1.1, 0.16, 0], r: 0.24, c: o.nose, a: 0.7, one: true },
    { at: [-0.1, 0.9, 0], r: 0.6, c: o.dark, a: 0.7, one: true }, { at: [0.82, 0.2, 0.48], r: 0.28, c: o.dark, a: 0.75 }, { at: [0.8, -0.02, 0.46], r: 0.14, c: blend(o.dark, 0x6a3a5a, 0.4), a: 0.55 }, { at: [0.95, -0.36, 0.12], r: 0.19, c: 0x3a1c18, a: 0.8 }, { at: [0.78, -0.4, 0.42], r: 0.14, c: 0x3a1c18, a: 0.75 }, { at: [1.46, -0.27, 0.1], r: 0.09, c: 0x24140e, a: 0.9 },
    { at: [-0.05, 0.1, 0.68], r: 0.2, c: 0xb8c890, a: 0.5 }, { at: [0.2, -0.6, 0.66], r: 0.2, c: o.dark, a: 0.55 },
  ];
  return { from: [0.3, -0.27, 0], far: 2.4, seg: seg(54, 54), skin: o.skin, rough: 0.01, blobs: B, paint: P };
}
/** Ohr: eine grosse, müde Schale mit Rissen im Rand. Spitze nach oben gebaut, `s` legt sie zur Seite. */
const ear = (o: Look, t: Tier): THREE.BufferGeometry => flesh({ from: [-0.075, -0.05, 0], far: 1.7, seg: seg(24, 30), skin: o.skin, rough: 0.01, blobs: [{ at: [0, -0.4, 0], r: [0.2, 0.5, 0.3], one: true }, { at: [-0.02, 0.15, 0.02], r: [0.12, 0.72, 0.44], k: 0.2, one: true }, { at: [-0.04, 0.8, 0.1], r: [0.075, 0.42, 0.18], k: 0.2, one: true }, { at: [0.2, 0.05, 0.02], r: [0.19, 0.6, 0.29], k: 0.08, cut: true, one: true },
  // Risse
  { at: [0, 0.34, 0.56], r: [0.4, 0.07, 0.3], k: 0.04, cut: true, one: true, rx: -0.5 }, ...(t > 1 ? [{ at: [0, 0.72, -0.2], r: [0.4, 0.06, 0.2], k: 0.04, cut: true, one: true, rx: 0.6 } as Blob] : []), ...(t > 2 ? [{ at: [0, -0.02, 0.62], r: [0.4, 0.05, 0.26], k: 0.04, cut: true, one: true, rx: 0.1 } as Blob] : [])],
  paint: [{ at: [0.05, 0, 0], r: 0.42, c: blend(o.pale, 0xd88a78, 0.5), a: 0.85, one: true }, { at: [0.05, 0.45, 0.05], r: 0.3, c: blend(o.pale, 0xd88a78, 0.4), a: 0.7, one: true }, { at: [-0.05, 1.15, 0.12], r: 0.36, c: o.dark, a: 0.8, one: true }, { at: [-0.12, 0.1, 0.1], r: 0.3, c: 0xb0c080, a: 0.4, one: true }] }).geo;

function head(b: Build, t: Tier, o: Look) {
  const H = b.part('head', [0.18, 0.96, 0], 'chest'), f = flesh(skull(t, o)), at = (p: V3): V3 => [HEAD[0] + p[0] * R, HEAD[1] + p[1] * R, HEAD[2] + p[2] * R], put = (m: Mat, g: THREE.BufferGeometry, p: V3 = O, lit = 1.12) => set(H, m, g, at(p), O, R, lit), line = (m: Mat, pts: V3[], rad: number[], c: number[], n = 7, flat = 1, k = 7) => put(m, cord(pts, rad, c, n, k, flat));
  // Falten im Nacken und an den Backen, rund um die Augen bleibt die Haut ruhig
  const calm = (p: V3) => soft(0.42, 0.75, Math.hypot(p[0] - EYE[0], p[1] - EYE[1], Math.abs(p[2]) - EYE[2])) * soft(0.75, 0.3, p[0]) * DEEP(), fold = (p: V3) => rolls(p[0] * 11 + p[1] * 2.5 + 0.7 * Math.sin(p[1] * 5 + Math.abs(p[2]) * 3)); put('skin1', swell(f.geo, p => 0.045 * calm(p) * (fold(p) - 0.7), p => 1 - 0.42 * calm(p) * (1 - fold(p))));
  const E: Eye = { iris: 0xf0a020, white: 0xd8c8a0, shape: 'round', lid: blend(o.skin, o.dark, 0.35), rim: 0x6a3424, lash: 0x16120c, turn: 0.4, tilt: -0.17, mood: -0.32, span: 0.98, fat: 1.35, ...o.eye };
  for (const s of [1, -1]) {
    const p: V3 = [EYE[0], EYE[1], EYE[2] * s]; put('eye', globe(EYES, E, s), p); put('skin1', lids(EYES, E, s, q => { const n = f.near([q[0] + p[0], q[1] + p[1], q[2] + p[2]]); return { ...n, p: [n.p[0] - p[0], n.p[1] - p[1], n.p[2] - p[2]] }; }), p);
    // Hauer: Sie stehen schräg nach aussen. Beim Steintroll ist einer abgebrochen
    const T = o.tusk * (t === 2 && s > 0 ? 0.55 : 1), w = 0.075 + t * 0.012, end = t === 2 && s > 0 ? w * 0.62 : 0.006; line('skin', [[0.88, -0.58, 0.34 * s], [0.99, -0.42 + T * 0.1, 0.38 * s], [1.03, -0.4 + T * 0.55, (0.41 + T * 0.22) * s], [1.0, -0.4 + T, (0.42 + T * 0.4) * s]], [w, w, w * 0.72, end], TUSK, 9); if (end > 0.01) H('skin1', new THREE.SphereGeometry(w * 0.6 * R, 7, 5), 0xa89468, at([1.0, -0.405 + T, (0.42 + T * 0.4) * s]));
    if (t === 3) line('skin', [[0.72, -0.58, 0.5 * s], [0.79, -0.42, 0.59 * s], [0.77, -0.2, 0.7 * s]], [0.07, 0.062, 0.006], TUSK, 8);
    for (const [x, z, l] of [[1.0, 0.09, 0.1], [0.96, 0.22, 0.075]] as const) line('skin', [[x, -0.5, z * s], [x + 0.02, -0.38, z * s], [x, -0.36 + l, z * 1.05 * s]], [0.05, 0.045, 0.018], [0x8a7448, 0xc8b480, 0xd8c898], 6);
    const N = b.part(s > 0 ? 'earR' : 'earL', [0.26, 1.05, s * 0.2], 'head'), g = ear(o, t); set(N, 'skin1', s > 0 ? g : mirror(g), [0.335, 0.985, s * 0.245], [s * 1.42, s * 0.3, 0.18], 0.155 + t * 0.008);
    // Warzen, links und rechts dieselben
    if (fine.q) for (const [x, y, z, r] of [[0.7, -0.05, 0.75, 0.055], [0.45, 0.7, 0.6, 0.05], [1.3, 0.2, 0.18, 0.045], [0.5, -0.62, 0.9, 0.06], [1.62, 0.08, 0.1, 0.04]].slice(0, 2 + t)) { const q = f.hit([x, y, z * s]); H('skin1', new THREE.SphereGeometry(r * R, 8, 6), blend(o.skin, o.nose, 0.6), at(go(q.p, q.n, -r * 0.25))); }
  }
  // Schopf: der rostrote Wirbel des heutigen Trolls, jetzt aus Haar. Beim Uralten ist er vermoost
  const q = chance(20 + t); for (let i = 0; i < some([13, 16, 22][t - 1]); i++) { const a = i * 2.4, w = 0.3 * Math.sqrt((i + 0.5) / 20), h = f.hit([-0.12 + Math.cos(a) * w, 1, Math.sin(a) * w * 1.1]), l = [0.52, 0.42, 0.36][t - 1] * (0.7 + q() * 0.6); line('skin1', [go(h.p, h.n, -0.05), go(h.p, [h.n[0] * 0.5 - 0.1, 1, h.n[2] * 0.7], l * 0.5), go(h.p, [h.n[0] * 0.4 - 0.75, 0.85, h.n[2] * 1.1 + (q() - 0.5) * 0.5], l)], [0.075, 0.06, 0.005], o.tuft, 5, 1, 5); }
  // Moosige Brauen und Wurzelbart. Der Bart beginnt unter der Lippe, das Maul bleibt frei
  if (t > 1) for (const s of [1, -1]) { const c = t === 3 ? o.tuft : o.cover, S = (v: V3): V3 => [v[0], v[1], v[2] * s], on = (u: number) => f.hit([0.95 - u * 0.25, 0.6 + 0.05 * Math.sin(u * 3), 0.1 + u * 0.62]); line('skin1', [0, 0.3, 0.65, 1].map(u => { const h = on(u); return S(go(h.p, h.n, 0.004)); }), [0.03, 0.062, 0.07, 0.03], [c[0], c[1], c[1]], 7, 1, 8); for (let i = 0; i < 3 + t; i++) { const u = 0.12 + (i / (2 + t)) * 0.88, h = on(u), l = 0.14 + u * (0.08 + t * 0.03); line('skin1', [S(go(h.p, h.n, 0.02)), S(go(go(h.p, h.n, 0.06), [0.05, 0.12 - u * 0.2, 1], l * 0.5)), S(go(go(h.p, h.n, 0.04), [-0.15, 0.05 - u * 0.75, 1], l))], [0.05, 0.04, 0.005], [c[1], c[1], c[2]], 5, 1, 4); } }
  if (t === 3) for (let i = 0; i < 13; i++) { const u = ((i / 12) * 2 - 1), a = u * 1.05, h = f.hit([0.3 + Math.cos(a) * 0.62, -0.95, Math.sin(a) * 0.72]), l = (0.95 - Math.abs(u) * 0.4) * (0.75 + ((i * 5) % 4) * 0.12), w = 0.065 - Math.abs(u) * 0.015, wig = (i % 2 ? 1 : -1) * 0.09; line('skin1', [go(h.p, h.n, -0.08), [h.p[0] + 0.12, h.p[1] - l * 0.25, h.p[2] * 1.08 + wig], [h.p[0] + 0.2, h.p[1] - l * 0.62, h.p[2] * 1.12 - wig], [h.p[0] + 0.14 + wig * 0.6, h.p[1] - l, h.p[2] * 1.05 + wig * 0.5]], [w, w * 0.9, w * 0.55, 0.008], [BARK[0], BARK[1], BARK[2]], 6); if (fine.q && i % 2) line('skin1', [[h.p[0] + 0.17, h.p[1] - l * 0.45, h.p[2] * 1.1], [h.p[0] + 0.28, h.p[1] - l * 0.6, h.p[2] * 1.2 + wig], [h.p[0] + 0.27, h.p[1] - l * 0.8, h.p[2] * 1.25 + wig * 1.6]], [w * 0.5, w * 0.35, 0.005], [BARK[1], BARK[2]], 5); }
}

// ---------- Rumpf ----------
/** Steine auf dem Rücken: Richtung vom Rumpf aus, Grösse, Neigung nach hinten, Drehung. */
const ROCKS: [V3, number, number, number][] = [[[-0.2, 1.4, 0.03], 0.17, 0.35, 0.3], [[-0.5, 1.22, 0.2], 0.15, 0.5, 0.75], [[-0.52, 1.2, -0.2], 0.16, 0.5, -0.65], [[-0.62, 0.98, 0.02], 0.145, 0.6, 0.1], [[-0.12, 1.3, 0.34], 0.12, 0.25, 1.1], [[-0.1, 1.3, -0.33], 0.115, 0.25, -1.2]];
const STUMP: V3 = [-0.42, 1.36, 0.02];
function torso(b: Build, t: Tier, o: Look) {
  const B = b.part('body', [0, 0.42, 0], ''), C = b.part('chest', [-0.02, 0.66, 0]), w = o.bulk, hump = [0.92, 1.04, 1.14][t - 1], from: V3 = [0, 0.64, 0], paunch = [0.86, 1, 1.08][t - 1];
  const hips = form({ from: [0, 0.42, 0], seg: seg(16, 22), skin: o.skin, rough: 0.008, blobs: [{ at: [-0.02, 0.44, 0], r: [0.22 * w, 0.17, 0.27 * w], one: true }, { at: [-0.12, 0.38, 0.11], r: [0.13, 0.12, 0.13], k: 0.05 }], paint: [{ at: [0, 0.3, 0], r: 0.2, c: o.dark, a: 0.8, one: true }] }, 2.6); set(B, 'skin1', hips.geo);
  const base: Blob[] = [
    { at: [-0.03, 0.72, 0], r: [0.27 * w, 0.27, 0.31 * w], one: true }, { at: [0.09, 0.545, 0], r: [0.275 * paunch, 0.215, 0.29 * paunch], k: 0.09, one: true }, { at: [-0.02, 0.5, 0.19 * paunch], r: [0.17, 0.12, 0.12], k: 0.06 },
    { at: [-0.16, 0.98, 0], r: [0.25 * hump, 0.22 * hump, 0.31 * w], k: 0.12, one: true }, { at: [-0.02, 0.92, 0.29], r: [0.17 * w, 0.165 * w, 0.17 * w], k: 0.1 }, { at: [0.17, 0.94, 0], r: [0.17, 0.15, 0.165], k: 0.1, one: true },
    // Schlaffe Brust, darunter die Falte über dem Bauch, Nabel, Rinne im Rücken
    { at: [0.17, 0.745, 0.125], r: [0.1, 0.085, 0.125], k: 0.06, rz: -0.3 }, { at: [0.31, 0.665, 0.12], r: [0.13, 0.024, 0.16], k: 0.07, cut: true, rx: -0.16 }, { at: [0.09 + 0.285 * paunch, 0.55, 0], r: [0.05, 0.022, 0.028], k: 0.03, cut: true, one: true }, { at: [-0.36, 0.72, 0], r: [0.1, 0.24, 0.022], k: 0.07, cut: true, one: true },
  ];
  const paint: Stain[] = [{ at: [0.36, 0.52, 0], r: 0.27, c: o.pale, a: 0.95, one: true }, { at: [0.3, 0.76, 0], r: 0.18, c: o.pale, a: 0.6, one: true }, { at: [-0.3, 0.95, 0], r: 0.32, c: o.dark, a: 0.75, one: true }, { at: [0.09 + 0.27 * paunch, 0.55, 0], r: 0.035, c: o.dark, a: 0.9, one: true }, { at: [0, 0.6, 0.32], r: 0.1, c: o.dark, a: 0.45 }, { at: [0.05, 0.72, 0.3], r: 0.05, c: 0xb8c890, a: 0.7 }, { at: [-0.28, 0.66, 0.16], r: 0.06, c: 0xb8c890, a: 0.7 }, { at: [0.22, 0.47, 0.22], r: 0.05, c: o.dark, a: 0.5 }];
  const raw = form({ from, far: 0.8, seg: seg(30, 34), skin: o.skin, blobs: base }, 2.6), rocks = t === 2 ? ROCKS.map(([d, r, tip, spin], i) => ({ ...raw.hit(d), r, tip, spin, i })) : [];
  // Um jeden Stein staut sich die Haut zu einem Wulst: Er ist gewachsen, nicht aufgesetzt
  const f = form({ from, far: 0.8, seg: seg(54, 58), skin: o.skin, rough: 0.012, paint, blobs: [...base, ...rocks.map((q): Blob => ({ at: go(q.p, q.n, -0.02), r: [q.r * 0.86, q.r * 0.42, q.r * 0.86], k: 0.06, one: true })), ...(t === 3 ? [{ at: go(raw.hit(STUMP).p, raw.hit(STUMP).n, -0.03), r: [0.17, 0.09, 0.17], k: 0.09, one: true } as Blob] : [])] }, 2.6);
  // Hautwülste: an den Flanken, unter dem Buckel und im Genick
  const flank = (p: V3) => Math.min(1, soft(0.14, 0.24, Math.abs(p[2])) * soft(0.9, 0.78, p[1]) + soft(-0.1, -0.2, p[0]) * soft(0.92, 0.8, p[1])) * DEEP(), neck = (p: V3) => soft(0.02, 0.12, p[0]) * soft(0.84, 0.92, p[1]) * DEEP(), fold = (p: V3) => rolls(p[1] * 34 + 1.1 * Math.sin(p[0] * 9 + Math.abs(p[2]) * 6) + 0.5 * Math.sin(p[2] * 13)), ring = (p: V3) => rolls(p[0] * 42 + p[1] * 8);
  const skin = swell(f.geo, p => 0.014 * flank(p) * (fold(p) - 0.7) + 0.013 * neck(p) * (ring(p) - 0.7), p => 1 - 0.45 * flank(p) * (1 - fold(p)) - 0.4 * neck(p) * (1 - ring(p))); set(C, 'skin1', skin);

  // Moos: auf allem, was nach oben schaut, dichter in den Ritzen um Steine und Stumpf
  const root = raw.hit(STUMP), mask = (p: V3, n: V3) => { let m = n[1] * 0.8 - 0.72 + o.moss * 0.9 + 0.26 * mist(p, 13, t) + 0.12 * mist(p, 33) - soft(0.02, 0.2, p[0]) * 1.1; for (const q of rocks) m = Math.max(m, 0.32 - Math.abs(far(p, q.p) - q.r * 0.72) * 7 + 0.1 * mist(p, 30)); if (t === 3) m = Math.max(m, 0.5 - Math.max(0, far(p, root.p) - 0.12) * 5); return m; };
  const green = moss(f.geo, o, 0.016 + t * 0.006, mask); set(C, 'skin1', green);
  const spots: Spot[] = [], A = green.attributes.position, N = green.attributes.normal, X = green.index!, q = chance(7 + t), n = X.count ? some([50, 90, 140][t - 1]) : 0; for (let i = 0; i < n * 4 && spots.length < n; i++) { const v = X.getX(Math.floor(q() * X.count)), p: V3 = [A.getX(v), A.getY(v), A.getZ(v)], m: V3 = [N.getX(v), N.getY(v), N.getZ(v)]; if (mask(p, m) > 0.02) spots.push({ p, n: m }); } blades(C, spots, 0.042 + t * 0.004, 0.0052 / [0.5, 0.75, 1, 1.1][fine.q], [o.cover[1], o.cover[1], o.cover[2]], [-0.35, -0.1, 0], 9);

  for (const s of rocks) { const n = unit(go(s.n, [-1, 0.15, 0], s.tip)); set(C, 'rock', slab(s.i % 3), go(s.p, n, s.r * 0.38), stand(n, s.spin + Math.PI / 2), [s.r, s.r * 0.95, s.r], 2.3); }
  const hit = (d: V3) => f.hit(d);
  if (t === 1) { shroom(C, hit([-0.3, 1.35, 0.16]), 0.034, CAP, 1); shroom(C, hit([-0.36, 1.32, 0.24]), 0.024, CAP, 2); shroom(C, hit([-0.42, 1.3, -0.12]), 0.027, CAP, 3); }
  if (t === 2) { shroom(C, hit([-0.32, 1.35, 0.16]), 0.036, CAP, 4); shroom(C, hit([-0.4, 1.3, -0.02]), 0.03, CAP, 5); shelf(C, hit([-0.5, 0.86, 0.36]), 0.07); shelf(C, hit([-0.5, 0.78, 0.33]), 0.055); }
  if (t === 3) {
    // Baumstumpf: Rinde aussen, Jahrringe oben, Wurzeln kriechen über den Buckel
    const up = unit(go(root.n, [-0.12, 1.3, 0], 1)), foot = go(root.p, root.n, -0.02), top = go(foot, up, 0.235), r = 0.115, sx = unit([up[1], -up[0], 0]), sz: V3 = [0, 0, 1], bark = cord([go(foot, up, -0.05), go(foot, up, 0.0), go(foot, up, 0.06), go(foot, up, 0.14), go(foot, up, 0.215), top], [r * 1.55, r * 1.42, r * 1.1, r, r * 1.02, r * 0.94], [BARK[0], BARK[1], BARK[1], BARK[2]], 34, 14);
    const furrow = (p: V3) => { const d = [p[0] - foot[0], p[2] - foot[2]], a = Math.atan2(d[1], d[0]); return Math.abs(Math.sin(a * 6 + 0.8 * Math.sin(p[1] * 40) + Math.sin(a * 2) * 0.8)) ** 0.6; }; set(C, 'skin1', swell(bark, p => (0.02 * furrow(p) - 0.014) * Math.min(1, DEEP() + 0.3), p => 0.42 + 0.68 * furrow(p)));
    const wood = cord([go(top, up, -0.03), go(top, up, -0.004), go(top, up, 0.002), go(top, up, -0.004), go(top, up, -0.01)], [r * 0.99, r * 0.95, r * 0.6, r * 0.25, 0.001], [0xa8804c, 0xd0a86c], 24, 16), T = wood.attributes.tint, W = wood.attributes.position; for (let i = 0; i < W.count; i++) { const d = go([W.getX(i), W.getY(i), W.getZ(i)], top, -1), k = 0.78 + 0.3 * Math.sin((Math.hypot(...d) / r) * 21 + Math.sin(Math.atan2(d[2], d[0]) * 3) * 0.6); T.setXYZ(i, T.getX(i) * k, T.getY(i) * k, T.getZ(i) * k); } set(C, 'skin1', wood);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.35, L = [0.3, 0.22, 0.27, 0.34][i % 4], way = [0.085, 0.14, 0.21, L * 0.55 + 0.1, L + 0.04].map((d, j): V3 => { const e = a + Math.sin(j * 1.9 + i) * 0.14 * (j > 1 ? 1 : 0), p = go(go(root.p, sx, Math.cos(e) * d), sz, Math.sin(e) * d); if (!j) return go(p, up, 0.075); const h = f.hit(p); return go(h.p, h.n, [0, 0.03, 0.016, 0.012, -0.014][j]); }); rope(C, 'skin1', way, [0.042, 0.036, 0.026, 0.019, 0.009], [BARK[1], BARK[1], BARK[2], BARK[1]], 8); }
    // Ein junger Trieb mit Blättern: Der Stumpf lebt noch
    const s0 = go(go(top, sx, -0.07), sz, -0.05), tip = go(s0, [-0.25, 1, -0.3], 0.13); rope(C, 'skin1', [go(s0, up, -0.03), go(s0, [-0.05, 1, 0], 0.07), tip], [0.012, 0.009, 0.005], [BARK[1], 0x7a9a3a], 6); for (let i = 0; i < 5; i++) { const a = i * 2.4, p = go(tip, [0, -1, 0], (4 - i) * 0.018), d: V3 = [Math.cos(a), 0.55, Math.sin(a)]; rope(C, 'skin1', [p, go(p, d, 0.035), go(p, [d[0], 0.35, d[2]], 0.075)], [0.004, 0.021, 0.002], [0x6a9a2a, 0x9acc3a, 0xb8e058], 6, 0.25); }
    const side = (a: number, u: number): Spot => { const n = unit(go(go(O, sx, Math.cos(a)), sz, Math.sin(a))); return { p: go(go(foot, up, u), n, r * 0.97), n }; }; shelf(C, side(-0.6, 0.12), 0.058); shelf(C, side(-0.3, 0.17), 0.042); shelf(C, side(2.2, 0.13), 0.055);
    for (const [d, r0, k] of [[[-0.12, 1.4, 0.2], 0.046, 1], [[-0.06, 1.4, 0.29], 0.032, 2], [[-0.2, 1.4, 0.3], 0.028, 3], [[-0.1, 1.4, -0.24], 0.042, 4], [[-0.2, 1.35, -0.34], 0.03, 5], [[-0.66, 1.05, 0.16], 0.036, 6], [[-0.66, 1.1, -0.12], 0.044, 7]] as [V3, number, number][]) shroom(C, hit(d), r0, CAP, k);
    shelf(C, hit([-0.5, 0.8, 0.33]), 0.08); shelf(C, hit([-0.52, 0.72, 0.28]), 0.06); shelf(C, hit([-0.5, 0.78, -0.35]), 0.075);
  }
  // Moosbärte hängen vom Rand des Bewuchses über den Rücken
  if (t > 1) for (let i = 0; i < some(t * 6); i++) { const u = (i + 0.5) / some(t * 6), a = 1.75 + u * 2.78, h = hit([Math.cos(a) * 0.5, 0.96 + 0.05 * Math.sin(i * 5), Math.sin(a) * 0.5]); drape(C, h.p, (0.1 + 0.05 * t) * (0.7 + ((i * 7) % 5) * 0.13), 0.018 + t * 0.002, o.cover, h.n, i + 40); }
  // Warzen auf Bauch, Flanken und Rücken
  if (fine.q) { const v = chance(31); for (let i = 0; i < 12 + t * 6; i++) { const a = v() * 6.283, h = hit([Math.cos(a) * 0.5, 0.4 + v() * 0.55, Math.sin(a) * 0.5]), r = 0.007 + v() * 0.009; if (h.n[0] > 0.93) continue; C('skin1', new THREE.SphereGeometry(r, 6, 4), blend(o.skin, i % 3 ? o.pale : o.dark, 0.45), go(h.p, h.n, -r * 0.2)); } }
  // Schurz aus Moos und Schilf, der aus den Hüften wächst. Zwei Lagen, die innere dunkler
  for (const k of [0, 1]) { const m = some(26); for (let i = 0; i < m; i++) { const a = ((i + k * 0.5) / m) * 6.283, x = Math.cos(a), z = Math.sin(a), h = hips.hit([x * 0.5, 0.42, z * 0.5]), l = (0.17 + ((i * 7 + k * 3) % 5) * 0.016) * (Math.abs(z) > 0.75 ? 0.7 : 1); drape(B, [h.p[0] + x * (0.012 - k * 0.014), 0.43, h.p[2] + z * (0.012 - k * 0.014)], l, 0.03 / [0.55, 0.75, 1, 1.05][fine.q], k ? [o.cover[0], tone(o.cover[0], 0.7)] : [o.cover[0], i % 4 ? o.cover[1] : 0x8a6a34, i % 4 ? o.cover[2] : 0xb89a58], [x, 0, z], i + k * 50); } }
}

// ---------- Glieder ----------
/** Bein: kurz und dick wie ein Baumstrunk, mit Falten am Knie und breiten Zehen. Gelenke und Längen sind dieselben wie bei `Build.leg`. */
function leg(b: Build, name: string, s: number, phase: number, o: Look) {
  const x = 0, y = 0.4, z = 0.2 * s, r = 0.14, l = (y - r * 0.6) * 0.545, w = 0.75 + o.limb * 0.25, up = b.part(name, [x, y, z], ''), low = b.part(name + 'k', [x, y - l, z], name), f = b.part(name + 'f', [x, y - 2 * l, z], name + 'k'), Y = y - 2 * l; b.legs.push({ name, x, y, z, r, phase, bend: 1 });
  const limb = (pts: V3[], rad: number[], c: number[]) => { const fold = (p: V3) => rolls(p[1] * 58 + Math.sin(p[2] * 16) + 0.6 * Math.sin(p[0] * 21)), k = DEEP(); return swell(cord(pts, rad.map(q => q * w), c, 16, 17), p => 0.01 * k * (fold(p) - 0.7), p => 1 - 0.42 * k * (1 - fold(p))); };
  set(up, 'skin1', limb([[x - 0.02, y + 0.08, z * 0.9], [x, y, z], [x + 0.01, y - l * 0.6, z], [x + 0.004, y - l * 1.15, z]], [0.06, 0.135, 0.125, 0.1, 0.085], [o.skin, o.skin, blend(o.skin, o.dark, 0.3)]));
  set(low, 'skin1', limb([[x + 0.004, y - l * 0.78, z], [x + 0.012, y - l, z], [x - 0.006, y - l * 1.5, z], [x, y - l * 2.1, z]], [0.085, 0.11, 0.104, 0.092, 0.1], [blend(o.skin, o.dark, 0.3), o.dark]));
  set(f, 'skin1', flesh({ seg: seg(15, 22), skin: blend(o.dark, o.skin, 0.2), rough: 0.014, blobs: [{ at: [0, 0.05, 0], r: [0.8, 0.52, 0.72], one: true }, { at: [0.62, -0.12, 0], r: [0.66, 0.32, 0.82], k: 0.3, one: true }, { at: [-0.45, -0.12, 0], r: [0.42, 0.32, 0.52], k: 0.2, one: true }], paint: [{ at: [0.3, -0.5, 0], r: 0.8, c: 0x3a3420, a: 0.7, one: true }] }).geo, [x + 0.045, Y - 0.002, z], O, 0.125 * w);
  for (const q of [-1, 0, 1]) { const d = q * 0.066 * w, k = (q === -s ? 0.044 : 0.037) * w; rope(f, 'skin1', [[x + 0.09, Y - 0.006, z + d], [x + 0.165, Y - 0.004, z + d * 1.12], [x + 0.205, Y - 0.016, z + d * 1.16], [x + 0.225, Y - 0.02, z + d * 1.17]], [k * 0.8, k, k * 0.9, 0.004], [o.dark, blend(o.dark, o.skin, 0.45), blend(o.dark, o.skin, 0.3)], 9); rope(f, 'skin', [[x + 0.19, Y + 0.008, z + d * 1.14], [x + 0.226, Y - 0.002, z + d * 1.18], [x + 0.25, Y - 0.028, z + d * 1.2]], [k * 0.6, k * 0.62, k * 0.2], NAIL, 7, 0.6); }
}
/** Arm von der Schulter bis zu den Fingern, für die rechte Seite gebaut. Die Finger hängen halb gekrümmt knapp über dem Boden. */
function arm(b: Build, t: Tier, o: Look) {
  const half: [Mat, THREE.BufferGeometry][] = [], w = o.limb, Zs = 0.012 * (t - 1), W: V3 = [0.13, 0.25, 0.52 + Zs], grown: ((add: Add, s: number) => void)[] = [];
  const raw = cord([[-0.02, 0.93, 0.24], [-0.01, 0.95, 0.33], [-0.005, 0.9, 0.42], [-0.035, 0.75, 0.49 + Zs], [-0.05, 0.6, 0.52 + Zs], [0.0, 0.46, 0.53 + Zs], [0.07, 0.34, 0.525 + Zs], W], [0.06, 0.12, 0.152, 0.15, 0.122, 0.105, 0.098, 0.108, 0.124, 0.122, 0.1, 0.078].map(q => q * w), [o.skin, o.skin, o.skin, blend(o.skin, o.dark, 0.25), blend(o.skin, o.dark, 0.6), o.dark], 22, 42);
  const crook = (p: V3) => (Math.exp(-(((p[1] - 0.6) / 0.1) ** 2)) + soft(0.36, 0.28, p[1]) + 0.35 * soft(0.9, 0.7, p[1])) * DEEP(), fold = (p: V3) => rolls(p[1] * 52 + p[0] * 22 + 0.9 * Math.sin(p[2] * 14 + p[0] * 9)), blade = (p: V3) => 0.014 * Math.exp(-(((p[1] - 0.8) / 0.09) ** 2)) * Math.sin(p[0] * 26 + 1);
  half.push(['skin1', swell(raw, p => 0.013 * Math.min(1.1, crook(p)) * (fold(p) - 0.7) + blade(p), p => 1 - 0.42 * Math.min(1, crook(p)) * (1 - fold(p)))]);
  // Hand: breite Pranke mit Knöcheln, drei dicke Finger und ein Daumen
  const hx = W[0], hy = W[1], hz = W[2], skin = blend(o.dark, o.skin, 0.25);
  const palm = flesh({ seg: seg(17, 22), skin, rough: 0.014, blobs: [{ at: [0, 0.2, 0], r: [0.62, 0.7, 0.6], one: true }, { at: [0.14, -0.42, 0], r: [0.6, 0.66, 0.86], k: 0.3, one: true }, ...[-1, 0, 1].map((q): Blob => ({ at: [0.42, -0.78, q * 0.52], r: [0.3, 0.28, 0.27], k: 0.14, one: true }))], paint: [{ at: [-0.6, -0.6, 0], r: 0.7, c: blend(o.pale, 0xb89070, 0.3), a: 0.6, one: true }, ...[-1, 0, 1].map((q): Stain => ({ at: [0.72, -0.72, q * 0.52], r: 0.24, c: o.pale, a: 0.45, one: true }))] }).geo, K = 0.105 * w; palm.scale(K, K, K); palm.translate(hx, hy - 0.012, hz); half.push(['skin1', palm]);
  const S = (m: Mat, pts: V3[], rad: number[], c: number[], n = 9, flat = 1) => half.push([m, cord(pts, rad, c, n, n, flat)]);
  for (let i = 0; i < 4; i++) { const thumb = i === 3, q = (i - 1) * 0.056 * w, y = hy - 0.012 - 0.078 * w, k = [0.035, 0.038, 0.034, 0.034][i] * w, P: V3[] = thumb ? [[hx - 0.01, hy - 0.02, hz - 0.045 * w], [hx + 0.045 * w, hy - 0.055 * w, hz - 0.1 * w], [hx + 0.075 * w, hy - 0.1 * w, hz - 0.105 * w], [hx + 0.078 * w, hy - 0.13 * w, hz - 0.095 * w]] : [[hx + 0.03 * w, y + 0.012, hz + q], [hx + 0.072 * w, y - 0.025 * w, hz + q * 1.1], [hx + 0.076 * w, y - 0.066 * w, hz + q * 1.15], [hx + 0.045 * w, y - 0.098 * w, hz + q * 1.12]];
    S('skin1', P, [k * 0.85, k * 1.08, k * 0.9, k * 1.0, k * 0.9, k * 0.35], [skin, skin, blend(skin, o.pale, 0.2)]); const a = P[2], e = P[3], d = unit(go(e, a, -1)); S('skin', [go(go(e, d, -0.022), [0.6, 0, 0], k), go(go(e, d, 0.006), [0.62, 0, 0], k), go(go(e, d, 0.03 + t * 0.004), [0.25, 0, 0], k)], [k * 0.55, k * 0.55, k * 0.12], NAIL, 7, 0.6); }
  // Moos auf der Schulter
  const mask = (p: V3, n: V3) => n[1] * 0.75 - 0.74 + o.moss * 1.05 + 0.24 * mist(p, 15, t + 2) + soft(0.78, 0.98, p[1]) * 0.2 - soft(0.72, 0.6, p[1]) * 2 - soft(0.06, 0.16, p[0]) * 0.4, green = moss(raw, o, 0.014 + t * 0.005, mask); if (green.index!.count) half.push(['skin1', green]);
  const A = raw.attributes.position, N = raw.attributes.normal, q = chance(50 + t), spots: Spot[] = [], n = some([14, 26, 40][t - 1]); for (let i = 0; i < 900 && spots.length < n; i++) { const v = Math.floor(q() * A.count), p: V3 = [A.getX(v), A.getY(v), A.getZ(v)], m: V3 = [N.getX(v), N.getY(v), N.getZ(v)]; if (mask(p, m) > 0.02) spots.push({ p: go(p, m, 0.01), n: m }); }
  /** Nächste Stelle auf der Haut des Arms. */
  const near = (x: V3): Spot => { let b = 0, d = 9; for (let i = 0; i < A.count; i++) { const e = far(x, [A.getX(i), A.getY(i), A.getZ(i)]); if (e < d) { d = e; b = i; } } return { p: [A.getX(b), A.getY(b), A.getZ(b)], n: [N.getX(b), N.getY(b), N.getZ(b)] }; };
  const mir = (p: V3, s: number): V3 => [p[0], p[1], p[2] * s]; grown.push((add, s) => blades(add, spots.map(h => ({ p: mir(h.p, s), n: mir(h.n, s) })), 0.04 + t * 0.004, 0.0052 / [0.5, 0.75, 1, 1.1][fine.q], [o.cover[1], o.cover[1], o.cover[2]], [-0.2, -0.3, 0.2 * s], 4));
  // Moosbärte an Oberarm und Unterarm
  if (t > 1) for (let i = 0; i < 4 + t * 2; i++) { const low = i % 2 === 1, u = ((i * 5) % 9) / 8, l = 0.09 + ((i * 5) % 4) * 0.025 + t * 0.012; grown.push((add, s) => drape(add, low ? [-0.11 - 0.05 * w + u * 0.03, 0.62 - u * 0.06, (0.49 + u * 0.08) * s] : [-0.02 - 0.135 * w, 0.9 - 0.02 * (i % 3), (0.36 + u * 0.12) * s], l, 0.0145, o.cover, [-1, 0, 0.3 * s], i + 70)); }
  if (t === 2) grown.push((add, s) => { for (const [p, d, r, k] of [[[-0.03, 1.02, 0.4], [-0.25, 1, 0.45], 0.125, 0], [[-0.12, 0.95, 0.48], [-0.7, 0.8, 0.6], 0.1, 2]] as [V3, V3, number, number][]) { const g = slab(k), m = s > 0 ? g : mirror(g), n = mir(unit(d), s); set(add, 'rock', m, go(mir(p, s), n, r * 0.2), stand(n, s * (0.4 + k)), r, 2.3); } for (const [p, d, r] of [[[-0.12, 0.5, 0.66], [-0.6, 0.9, 0.6], 0.068], [[-0.05, 0.41, 0.68], [-0.4, 0.9, 0.7], 0.054]] as [V3, V3, number][]) { const g = slab(1), n = mir(unit(d), s), h = near(p); set(add, 'rock', s > 0 ? g : mirror(g), mir(go(h.p, h.n, 0.008), s), stand(n, 0.6 * s), r, 2.3); } });
  if (t === 3) grown.push((add, s) => { for (const [p, r, k] of [[[-0.04, 1.06, 0.4], 0.04, 1], [[0.03, 1.05, 0.44], 0.027, 2]] as [V3, number, number][]) shroom(add, { p: mir(p, s), n: mir(unit([0, 1, 0.3]), s) }, r, CAP, k); });
  for (const s of [1, -1]) { const add = b.part(s > 0 ? 'armR' : 'armL', [0, 0.92, s * 0.4], 'chest'); for (const [m, g] of half) set(add, m, s > 0 ? g : mirror(g)); for (const g of grown) g(add, s); if (fine.q) for (const [x, y, z, r] of [[0.2, 0.8, 0.6, 0.012], [-0.2, 0.72, 0.65, 0.01], [0.2, 0.47, 0.7, 0.013], [0.05, 0.4, 0.8, 0.009]]) { const h = near([x, y, z]); add('skin1', new THREE.SphereGeometry(r * w, 6, 4), blend(o.skin, o.pale, 0.4), mir(go(h.p, h.n, -0.001), s)); }}
}

function draw(t: Tier): Draw {
  const b = new Build(), o = LOOK[t]; torso(b, t, o); head(b, t, o); arm(b, t, o); leg(b, 'legR', 1, 0, o); leg(b, 'legL', -1, Math.PI, o);
  return { b, h: [1.28, 1.36, 1.5][t - 1], hipY: 0.42, gait: G({ reach: 0.25, stand: 0.6, lift: 0.1, bob: 0.03, lean: 0.12, roll: 0.13, sway: 0.05, twist: 0.2 }) };
}
/** Der neue Troll in drei Fassungen. */
export const TROLL: Entwurf = { names: ['Moostroll', 'Steintroll', 'Uralter'], from: [5, 7, 11], grown: [1, 1.1, 1.22], model: models('troll', draw) };
