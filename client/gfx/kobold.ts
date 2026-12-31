// Entwurf für den neuen Kobold: ein geduckter Grubenkerl mit langer Schnauze, Fledermausohren und Stachelkamm.
// Drei Fassungen: Späher (Welle 1), Schläger (Wellen 7 und 10), Hauptmann (Wellen 14 und 15).
// Er hat dieselben Gelenke wie der bisherige Kobold in `creeps.ts`, darum läuft er mit demselben Gang. Im Spiel steht er noch nicht.
import * as THREE from 'three';
import { Build, G, make } from './creeps.ts';
import type { CreepModel, Draw } from './creeps.ts';
import { fine, more } from './models.ts';
import type { Mat } from './models.ts';
import { flesh, mirror, tube } from './flesh.ts';
import type { Blob, Flesh, Shape3, Stain, V3 } from './flesh.ts';
import { globe, lashes, lids } from './eyes.ts';
import type { Eye } from './eyes.ts';

export type Tier = 1 | 2 | 3;
export const TIERS: Record<Tier, string> = { 1: 'Späher', 2: 'Schläger', 3: 'Hauptmann' };
/** Welche Fassung in welcher Welle kommt und wie gross sie neben der ersten ist. */
export const tierOf = (wave: number): Tier => (wave < 7 ? 1 : wave < 14 ? 2 : 3), GROWN: Record<Tier, number> = { 1: 1, 2: 1.08, 3: 1.18 };

type Add = ReturnType<Build['part']>;
const O: V3 = [0, 0, 0], seg = (a: number, b: number): [number, number] => [Math.round(a * [0.3, 0.55, 1, 1.7][fine.q]), Math.round(b * [0.34, 0.6, 1, 1.6][fine.q])];
const tone = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex(), blend = (a: number, b: number, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
/** Netz mit eigenen Farben an seinen Platz setzen. `s` spiegelt es für die linke Seite. */
const set = (add: Add, m: Mat, g: THREE.BufferGeometry, p: V3 = O, r: V3 = O, k: V3 | number = 1, lit = 1.12) => add(m, g, 0xffffff, p, r, k, 1, lit);
const hose = (add: Add, m: Mat, pts: V3[], rad: number[], c: number[], n = 9, flat = 1, lit = 1.12) => set(add, m, tube(pts, rad, more(n, 0.6), c, [1], flat, Math.max(3, Math.round(pts.length * [1, 1.6, 2.6, 4][fine.q]))), O, O, 1, lit);
const HORN = [0x3a2a22, 0x8a7458, 0xd8c8a0], CLAW = [0x2a1c18, 0x5a4438, 0xc0a884];

interface Look { skin: number; dark: number; pale: number; vest: number; trim: number; eye: Partial<Eye>; quills: number; quill: number; tips: number[] }
const LOOK: Record<Tier, Look> = {
  1: { skin: 0xc4602c, dark: 0x7a2e1a, pale: 0xe0ac6c, vest: 0x3a5f92, trim: 0x8a6a3a, eye: { iris: 0xe8a818, white: 0xd8c088, wide: 0.78, pupil: 0.42, glow: 0, up: 0.62, low: 0.42, mood: 0.12 }, quills: 7, quill: 0.12, tips: [0x4a1c12, 0x9a3a1c, 0xe08a3a] },
  2: { skin: 0xac4226, dark: 0x5e2018, pale: 0xcf9258, vest: 0x5a3a24, trim: 0xa88a4a, eye: { iris: 0xf09010, white: 0xc8a068, wide: 0.7, pupil: 0.34, glow: 1, up: 0.5, low: 0.36, mood: 0.42 }, quills: 9, quill: 0.17, tips: [0x2e1210, 0x7a2416, 0xe8641e] },
  3: { skin: 0x86282a, dark: 0x3e1218, pale: 0xb87a50, vest: 0x2e2228, trim: 0xc89a3a, eye: { iris: 0xff7a10, white: 0x8a4a28, wide: 0.7, pupil: 0.3, glow: 2, up: 0.46, low: 0.32, mood: 0.6 }, quills: 11, quill: 0.23, tips: [0x1c0c10, 0x5a1218, 0xff5a1a] },
};

/** Kopf in Kopfradien um seine Mitte. Der Strahl, der die Haut abtastet, geht vom Maul aus, damit der Spalt sauber bleibt. */
const HEAD: V3 = [0.12, 0.77, 0], R = 0.2, EYE: V3 = [0.6, 0.27, 0.43], EYES = 0.27;
function skull(t: Tier, o: Look): Shape3 {
  const jaw = [0.9, 1.08, 1.25][t - 1], brow = [0.8, 1.15, 1.4][t - 1], open = [0.03, 0.05, 0.07][t - 1], red = blend(o.skin, 0x7a1810, 0.45);
  const B: Blob[] = [
    { at: [-0.16, 0.24, 0], r: [0.84, 0.74, 0.78], one: true }, { at: [0.05, -0.28, 0], r: [0.62, 0.52, 0.62 * Math.sqrt(jaw)], k: 0.34, one: true },
    { at: [0.86, -0.06, 0], r: [0.72, 0.3, 0.36], k: 0.34, one: true, rz: -0.12 }, { at: [1.42, -0.1, 0], r: [0.24, 0.2, 0.25], k: 0.16, one: true }, { at: [1.52, 0.02, 0], r: [0.13, 0.1, 0.15], k: 0.1, one: true },
    { at: [0.78, -0.52, 0], r: [0.68, 0.17 * jaw, 0.3 * jaw], k: 0.12, one: true, rz: 0.06 }, { at: [1.3, -0.47, 0], r: [0.15, 0.12 * jaw, 0.17 * jaw], k: 0.12, one: true },
    { at: [0.42, -0.02, 0.56], r: [0.3, 0.17, 0.15], k: 0.2, ry: 0.35 }, { at: [0.66, 0.55, 0.36], r: [0.32 * brow, 0.13 * brow, 0.24], k: 0.14, rx: -0.25 - t * 0.08, ry: 0.35, rz: -0.2 },
    { at: [0.92, 0.27, 0.58], r: [0.32, 0.25, 0.27], k: 0.12, cut: true }, { at: [1.0, 0.16, 0], r: [0.42, 0.08, 0.07], k: 0.12, one: true, rz: -0.25 },
    // Maulspalt: vorn gerade, hinten zieht er zu einem Grinsen hoch
    { at: [1.2, -0.33, 0], r: [0.62, open, 0.6], k: 0.03, cut: true, one: true }, { at: [0.52, -0.27, 0.46], r: [0.3, open * 0.9, 0.22], k: 0.04, cut: true, rz: -0.32 },
    { at: [1.6, 0.0, 0.1], r: [0.09, 0.045, 0.045], k: 0.03, cut: true, rx: 0.4 }, ...[0].map((i): Blob => ({ at: [0.98 + i * 0.13, 0.16 - i * 0.05, 0.2], r: [0.022, 0.12, 0.12], k: 0.05, cut: true, rz: 0.35 })),
  ];
  const P: Stain[] = [
    { at: [0.9, -0.62, 0], r: 0.6, c: o.pale, a: 0.85, one: true }, { at: [0.2, -0.75, 0], r: 0.5, c: o.pale, a: 0.8, one: true }, { at: [1.55, 0.02, 0], r: 0.2, c: 0x2a1412, a: 0.85, one: true }, { at: [0.85, 0.27, 0.52], r: 0.32, c: o.dark, a: 0.8 },
    { at: [-0.2, 1.0, 0], r: 0.62, c: o.dark, a: 0.85, one: true }, { at: [0.8, 0.28, 0], r: 0.3, c: o.dark, a: 0.5, one: true }, { at: [0.4, -0.1, 0.6], r: 0.26, c: red, a: 0.5 }, { at: [1.0, -0.33, 0.1], r: 0.2, c: 0x4a120e, a: 0.75 }, { at: [1.35, -0.33, 0], r: 0.2, c: 0x4a120e, a: 0.75, one: true },
  ];
  return { from: [0.12, -0.24, 0], far: 2.4, seg: seg(66, 64), skin: o.skin, rough: 0.008, blobs: B, paint: P };
}
/** Ohr: eine lange Schale mit hellem Inneren, gebaut um seine Mitte, Spitze nach oben, offen nach vorn. */
const earShape = (o: Look, long: number): Shape3 => ({ from: [0, -0.1, 0], far: 1.6, seg: seg(28, 34), skin: o.skin, rough: 0.008, blobs: [{ at: [0, -0.25, 0], r: [0.15, 0.5, 0.33], one: true }, { at: [-0.02, 0.35 * long, 0.03], r: [0.1, 0.6 * long, 0.2], k: 0.2, one: true }, { at: [-0.05, 0.85 * long, 0.07], r: [0.055, 0.35 * long, 0.08], k: 0.15, one: true }, { at: [0.17, -0.1, 0], r: [0.17, 0.55, 0.22], k: 0.06, cut: true, one: true }, { at: [0.13, 0.4 * long, 0.03], r: [0.12, 0.42 * long, 0.11], k: 0.06, cut: true, one: true }], paint: [{ at: [0.06, -0.1, 0], r: 0.34, c: 0xd87a5a, a: 0.9, one: true }, { at: [0.05, 0.4 * long, 0.03], r: 0.24, c: 0xc86848, a: 0.8, one: true }, { at: [-0.04, 1.1 * long, 0.08], r: 0.3, c: o.dark, a: 0.85, one: true }] });

/** Bein mit Schenkel, Schienbein und Pfote. Gelenke und Längen sind dieselben wie bei `Build.leg`. */
function leg(b: Build, name: string, s: number, phase: number, o: Look, t: Tier) {
  const x = 0, y = 0.3, z = 0.12 * s, r = 0.085, l = (y - r * 0.6) * 0.545, up = b.part(name, [x, y, z], ''), low = b.part(name + 'k', [x, y - l, z], name), f = b.part(name + 'f', [x, y - 2 * l, z], name + 'k'), Y = y - 2 * l; b.legs.push({ name, x, y, z, r, phase, bend: 1 });
  hose(up, 'skin1', [[x - 0.01, y + 0.04, z], [x, y - 0.02, z], [x + 0.005, y - l * 0.6, z], [x, y - l * 1.08, z]], [0.045, 0.1, 0.083, 0.054], [o.skin, o.skin, blend(o.skin, o.dark, 0.3)], 10);
  hose(low, 'skin1', [[x, y - l * 0.86, z], [x - 0.012, y - l * 1.25, z], [x - 0.004, y - l * 1.7, z], [x, y - l * 2.08, z]], [0.052, 0.057, 0.038, 0.036], [blend(o.skin, o.dark, 0.3), o.dark], 9);
  if (t > 1) hose(low, t === 3 ? 'metal' : 'skin1', [[x + 0.008, y - l * 1.2, z], [x + 0.008, y - l * 1.75, z]], [0.062, 0.05], [t === 3 ? 0x9a9aa8 : 0x6a4a30], 9); if (t === 1) hose(low, 'cloth', [[x, y - l * 1.35, z], [x, y - l * 1.72, z]], [0.056, 0.045], [0xb09a78, 0x8a7454], 8);
  set(f, 'skin1', flesh({ seg: seg(16, 22), skin: o.dark, rough: 0.01, blobs: [{ at: [0, 0, 0], r: [0.7, 0.42, 0.5], one: true }, { at: [0.55, -0.12, 0], r: [0.55, 0.28, 0.6], k: 0.3, one: true }, { at: [-0.45, -0.08, 0], r: [0.3, 0.32, 0.32], k: 0.2, one: true }] }).geo, [x + 0.03, Y - 0.008, z], O, 0.09);
  for (const q of [-1, 0, 1]) { const d = q * 0.04; hose(f, 'skin1', [[x + 0.05, Y + 0.008, z + d * 0.7], [x + 0.1, Y + 0.004, z + d * 1.1], [x + 0.145, Y - 0.028, z + d * 1.3]], [0.022, 0.026, 0.02], [o.dark, blend(o.dark, o.skin, 0.25)], 7); hose(f, 'skin', [[x + 0.135, Y - 0.02, z + d * 1.28], [x + 0.17, Y - 0.026, z + d * 1.36], [x + 0.19, Y - 0.046, z + d * 1.4]], [0.015, 0.011, 0.002], CLAW, 6); }
}
/** Arm bis zu den Fingern. `grip` schliesst die Hand um einen Stiel. */
function arm(add: Add, s: number, o: Look, t: Tier, hand: V3, grip: boolean) {
  const w = [0.88, 1.06, 1.22][t - 1], z = 0.2 * s, [hx, hy, hz] = hand, el: V3 = [(hx - 0.02) * 0.32 - 0.02, 0.44, hz + 0.035 * s];
  hose(add, 'skin1', [[0, 0.555, z - 0.05 * s], [0.0, 0.55, z + 0.02 * s], [el[0] * 0.6, 0.5, z + 0.055 * s], el, [(el[0] + hx) / 2, (el[1] + hy) / 2, hz + 0.02 * s], [hx - 0.02, hy + 0.015, hz]], [0.03, 0.068 * w, 0.056 * w, 0.045 * w, 0.053 * w, 0.034 * w], [o.skin, o.skin, blend(o.skin, o.dark, 0.35), o.dark], 10);
  set(add, 'skin1', flesh({ seg: seg(14, 20), skin: o.dark, rough: 0.01, blobs: [{ at: [0, 0, 0], r: [0.55, 0.5, 0.42], one: true }, { at: [0.3, -0.25, 0], r: [0.4, 0.35, 0.42], k: 0.25, one: true }] }).geo, [hx + 0.012, hy, hz], O, 0.075 * w);
  for (let i = 0; i < 4; i++) { const thumb = i === 3, q = (i - 1) * 0.034; const a: V3[] = thumb ? [[hx, hy + 0.01, hz - 0.03 * s], [hx + 0.045, hy + 0.015, hz - 0.05 * s], [hx + 0.066, hy - 0.012, hz - 0.03 * s]] : grip ? [[hx + 0.02, hy + q, hz + 0.028 * s], [hx + 0.068, hy + q, hz + 0.036 * s], [hx + 0.074, hy + q - 0.004, hz - 0.012 * s]] : [[hx + 0.02, hy - 0.02, hz + q], [hx + 0.062, hy - 0.05, hz + q * 1.35], [hx + 0.06, hy - 0.098, hz + q * 1.5]];
    hose(add, 'skin1', a, [0.021 * w, 0.02 * w, 0.015 * w], [o.dark, blend(o.dark, o.skin, 0.25)], 6); const e = a[2], v = [e[0] - a[1][0], e[1] - a[1][1], e[2] - a[1][2]], L = Math.hypot(...v), k = (0.034 + t * 0.004) / L; hose(add, 'skin', [e, [e[0] + v[0] * k * 0.6, e[1] + v[1] * k * 0.6, e[2] + v[2] * k * 0.6], [e[0] + v[0] * k - 0.006, e[1] + v[1] * k - 0.004, e[2] + v[2] * k]], [0.012, 0.009, 0.002], CLAW, 5); }
  // Handgelenk: Lumpen, Leder, dann Eisen
  const c: V3 = [(el[0] + hx * 2) / 3 - 0.01, (el[1] + hy * 2) / 3 + 0.008, hz + 0.012 * s], up: V3 = [el[0] * 0.75 + hx * 0.25, el[1] * 0.75 + hy * 0.25, hz + 0.028 * s]; hose(add, t === 3 ? 'metal' : t === 1 ? 'cloth' : 'skin1', [up, c], [0.058 * w, 0.046 * w], t === 3 ? [0xa0a0b0] : t === 2 ? [0x6a4a30, 0x4a3020] : [0xb09a78, 0x8a7454], 10);
}
/** Spitzhacke am Stiel. Mit jeder Fassung wird sie schwerer, der Hauptmann schwingt glühenden Stahl. */
function pick(add: Add, t: Tier, at: V3) {
  const lean = -0.16, long = [0.62, 0.7, 0.78][t - 1], P = (u: number, x = 0, z = 0): V3 => [at[0] + 0.04 - Math.sin(lean) * u + Math.cos(lean) * x, at[1] + Math.cos(lean) * u + Math.sin(lean) * x, at[2] + z + Math.max(0, u) * 0.36], top = long * 0.68, w = [1, 1.2, 1.45][t - 1];
  hose(add, 'skin1', [P(-long * 0.32), P(-0.05, 0.008), P(long * 0.3, -0.006), P(top + 0.05)], [0.017, 0.021, 0.019, 0.024], [0x5a3a22, 0x7a5432, 0x6a4628], 8); for (let i = 0; i < 3; i++) hose(add, 'skin1', [P(top - 0.09 + i * 0.024, -0.003), P(top - 0.075 + i * 0.024, 0.003)], [0.03, 0.03], [0xa08258], 8);
  const steel = [[0x6a6260, 0x9a9490, 0xb8b0a8], [0x70727e, 0xa6aab8, 0xd8dce6], [0x34303a, 0x6a6472, 0xb0aab8]][t - 1];
  hose(add, 'metal', [P(top + 0.01, -0.02), P(top + 0.02, 0.07 * w), P(top - 0.02, 0.15 * w), P(top - 0.09 * w, 0.225 * w)], [0.03 * w, 0.03 * w, 0.022 * w, 0.002], steel, 8, 0.62, 1.3); hose(add, 'metal', [P(top + 0.01, 0.02), P(top + 0.018, -0.07 * w), P(top - 0.005, -0.13 * w), P(top - 0.03, -0.18 * w)], t === 1 ? [0.03, 0.028, 0.026, 0.02] : [0.03 * w, 0.028 * w, 0.02 * w, 0.002], steel, 8, 0.62, 1.3);
  if (t === 3) hose(add, 'glow', [P(top - 0.005, 0.12 * w), P(top - 0.045, 0.18 * w), P(top - 0.1 * w, 0.232 * w)], [0.004, 0.017, 0.003], [0xc83208, 0xff7a1a, 0xffc85a], 7, 0.66, 1.25);
}

function draw(t: Tier): Draw {
  const b = new Build(), o = LOOK[t], bulk = [0.94, 1.05, 1.16][t - 1], B = b.part('body', [0, 0.32, 0], ''), H = b.part('head', [0.06, 0.62, 0]), A = b.part('armR', [0.02, 0.54, 0.24]), L = b.part('armL', [0.02, 0.54, -0.24]);
  leg(b, 'legR', 1, 0, o, t); leg(b, 'legL', -1, Math.PI, o, t);
  // Rumpf: krummer Rücken, schmale Hüfte, heller Bauch
  const trunk = (g: number, extra: Blob[], c: number, paint: Stain[], rough = 0.006): Shape3 => ({ from: [0, 0.45, 0], far: 0.6, seg: seg(34, 44), skin: c, rough, blobs: [{ at: [-0.01, 0.35, 0], r: [0.135 + g, 0.12 + g, 0.155 + g], one: true }, { at: [0.045, 0.42, 0], r: [0.135 + g, 0.13 + g, 0.14 + g], k: 0.08, one: true }, { at: [-0.035, 0.535, 0], r: [0.135 * bulk + g, 0.125 + g, 0.185 * bulk + g], k: 0.1, one: true }, { at: [0.045, 0.64, 0], r: [0.085 + g, 0.1 + g, 0.09 + g], k: 0.08, one: true, rz: -0.5 }, ...extra], paint });
  const skin = flesh(trunk(0, [], o.skin, [{ at: [0.2, 0.42, 0], r: 0.17, c: o.pale, a: 0.95, one: true }, { at: [0.15, 0.58, 0], r: 0.12, c: o.pale, a: 0.85, one: true }, { at: [-0.18, 0.52, 0], r: 0.16, c: o.dark, a: 0.8, one: true }])); set(B, 'skin1', skin.geo);
  // Weste: dieselbe Form etwas weiter, vorn, oben und unten ausgeschnitten. Wo sie fehlt, taucht sie unter die Haut.
  const cut = (g: number, w: number, low: number): Blob[] => [{ at: [0.24, 0.47, 0], r: [0.24, 0.26, w], k: 0.02, cut: true, one: true }, { at: [0, low, 0], r: [0.5, 0.1, 0.5], k: 0.012, cut: true, one: true }, { at: [0.09, 0.71 + g, 0], r: [0.2, 0.11, 0.17], k: 0.02, cut: true, one: true }];
  set(B, 'skin1', flesh(trunk(0.018, cut(0, [0.1, 0.085, 0.07][t - 1], 0.24), o.vest, [{ at: [0, 0.62, 0.12], r: 0.09, c: tone(o.vest, 1.5), a: 0.5 }, { at: [-0.1, 0.33, 0.1], r: 0.12, c: tone(o.vest, 0.5), a: 0.7 }], 0.004)).geo);
  // Gurt mit Schnalle, Beutel, Lendentuch
  const ring = Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * Math.PI * 2, { p, n } = skin.hit([Math.cos(a), 0.35 - Math.cos(a) * 0.015, Math.sin(a)].map((v, k) => (k === 1 ? 0.45 + (v - 0.45) * 5.2 : v)) as V3); return [p[0] + n[0] * 0.02, 0.35 - Math.cos(a) * 0.012, p[2] + n[2] * 0.02]; }); hose(B, 'skin1', ring, [0.027], [0x4a2e1c, 0x5a3a24, 0x4a2e1c], 8, 0.8);
  const bx = ring[0][0]; B('metal', new THREE.TorusGeometry(0.034, 0.009, more(7), more(18)), t === 1 ? 0xa8803a : 0xe0b04a, [bx + 0.026, 0.338, 0], [0, Math.PI / 2, 0], [1, 1, 1], 1, 1.2);
  set(B, 'skin1', flesh({ seg: seg(16, 20), skin: 0x6a4628, rough: 0.02, blobs: [{ at: [0, 0, 0], r: [0.7, 0.75, 0.5], one: true }, { at: [0, 0.45, 0.12], r: [0.72, 0.4, 0.5], k: 0.08, one: true }], paint: [{ at: [0, -0.8, 0], r: 0.7, c: 0x3a2414, a: 0.7, one: true }] }).geo, [-0.05, 0.305, 0.19], [0.15, 0, 0], 0.066);
  for (const [x, w, n] of [[1, 0.13, 5], [-1, 0.16, 6]] as const) for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1, z = u * w * 0.62, X = x > 0 ? 0.145 - u * u * 0.035 : -0.12 + u * u * 0.03, l = 0.11 + ((i * 7) % 4) * 0.014; hose(B, 'cloth', [[X, 0.345, z], [X + x * 0.022, 0.3, z * 1.05], [X + x * 0.022, 0.345 - l, z * 1.12]], [0.024, 0.023, 0.008], [tone(o.vest, 1.1), o.vest, tone(o.vest, 0.5)], 6, 0.35); }
  if (t === 1) { hose(B, 'cloth', [[0.02, 0.655, 0.105], [0.1, 0.61, 0.07], [0.125, 0.595, 0], [0.1, 0.61, -0.07], [0.02, 0.655, -0.105], [-0.07, 0.675, -0.05], [-0.07, 0.675, 0.05], [0.02, 0.655, 0.105]], [0.03, 0.036, 0.04, 0.036, 0.03, 0.03, 0.03, 0.03], [0xb08a3a, 0xc8a04a, 0x9a742e], 8); hose(B, 'cloth', [[0.13, 0.59, 0.02], [0.165, 0.54, 0.035], [0.17, 0.48, 0.03]], [0.03, 0.034, 0.006], [0xc8a04a, 0x9a742e], 7, 0.4); }
  // Schulterplatten: eine beim Schläger, zwei mit Dornen und dazu ein Brustblech beim Hauptmann
  for (const s of t === 1 ? [] : t === 2 ? [-1] : [1, -1]) { const N = s > 0 ? A : L, plate = flesh({ from: [0, 0.35, 0], seg: seg(20, 30), skin: t === 2 ? 0x8a8c98 : 0x6e6a78, rough: 0.012, blobs: [{ at: [0, 0, 0], r: [0.92, 0.62, 0.86], one: true }, { at: [0, -0.62, 0], r: [1.2, 0.62, 1.2], k: 0.05, cut: true, one: true }], paint: [{ at: [0, 0.1, 0.8 ], r: 0.35, c: o.trim, a: 0.8, one: true }] }); for (let i = 0; i < (t === 3 ? 2 : 1); i++) set(N, 'metal', plate.geo, [-0.005, 0.56 - i * 0.05, s * (0.24 + i * 0.026)], [s * (0.6 + i * 0.25), 0, 0], [0.13, 0.13, 0.125], 1.3); if (t === 3) for (let i = -1; i < 2; i++) hose(N, 'skin', [[i * 0.055, 0.615, s * 0.265], [i * 0.07, 0.665, s * 0.3], [i * 0.075 - 0.012, 0.715, s * 0.315]], [0.02, 0.014, 0.002], HORN, 7); }
  if (t === 3) for (let i = 0; i < 3; i++) { const y = 0.57 - i * 0.062, w = 0.1 - i * 0.016; hose(B, 'metal', [-1, -0.5, 0, 0.5, 1].map((u): V3 => { const { p, n } = skin.near([0.17 - u * u * 0.05, y - u * u * 0.012, u * w]); return [p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2]]; }), [0.022, 0.034, 0.037, 0.034, 0.022], [0x5e5a68, 0x8e8a98, 0x5e5a68], 8, 0.5, 1.3); }
  if (t > 1) hose(B, 'skin1', [[-0.13, 0.62, -0.13], [0.03, 0.655, -0.11], [0.17, 0.53, 0], [0.165, 0.44, 0.09], [0.06, 0.37, 0.185], [-0.13, 0.42, 0.13], [-0.19, 0.53, 0], [-0.13, 0.62, -0.13]], [0.017], [0x3a2418, 0x5a3c26], 7, 0.5);
  for (let i = 0; i < 3 + t; i++) hose(B, 'skin', [[-0.13 - Math.sin(i * 0.7) * 0.035, 0.63 - i * 0.052, 0], [-0.19 - Math.sin(i * 0.7) * 0.04, 0.655 - i * 0.054, 0], [-0.24 - Math.sin(i * 0.7) * 0.03 - t * 0.012, 0.655 - i * 0.058, 0]], [0.024, 0.015, 0.002], o.tips, 6);

  // Kopf
  const f: Flesh = flesh(skull(t, o)), at = (p: V3): V3 => [HEAD[0] + p[0] * R, HEAD[1] + p[1] * R, HEAD[2] + p[2] * R], on = (m: Mat, g: THREE.BufferGeometry, p: V3 = O, lit = 1.12) => set(H, m, g, at(p), O, R, lit), strand = (m: Mat, pts: V3[], rad: number[], c: number[], n = 7, lit = 1.12) => on(m, tube(pts, rad, more(n, 0.6), c, [1], 1, [3, 5, 8, 12][fine.q]), O, lit); on('skin1', f.geo);
  const E: Eye = { iris: 0xe8a818, white: 0xd8c088, shape: 'slit', lid: tone(o.skin, 0.8), rim: 0x4a1410, lash: 0x140806, turn: 0.5, tilt: 0.16, span: 0.95, fat: 1.15, ...o.eye };
  for (const s of [1, -1]) {
    const p: V3 = [EYE[0], EYE[1], EYE[2] * s]; on('eye', globe(EYES, E, s), p); on('skin1', lids(EYES, E, s, q => { const n = f.near([q[0] + p[0], q[1] + p[1], q[2] + p[2]]); return { ...n, p: [n.p[0] - p[0], n.p[1] - p[1], n.p[2] - p[2]] }; }), p); for (const w of lashes(EYES, E, s)) strand('skin1', w.map((q): V3 => [q[0] + p[0], q[1] + p[1], q[2] + p[2]]), [0.012, 0.01, 0.002], [0x140806], 4);
    // Zähne paarweise: oben klein, unten zwei Hauer, die mit jeder Fassung wachsen
    for (const [x, z, l] of [[1.44, 0.13, 0.13], [1.24, 0.24, 0.1], [1.02, 0.29, 0.12]] as const) strand('skin', [[x, -0.26, z * s], [x + 0.01, -0.32 - l * 0.4, z * 1.06 * s], [x - 0.01, -0.31 - l, z * 1.05 * s]], [0.034, 0.028, 0.003], [0xa88a5c, 0xe0d0a8, 0xece0c0], 6); const T = [0.2, 0.3, 0.42][t - 1]; strand('skin', [[1.14, -0.42, 0.24 * s], [1.18, -0.36 + T * 0.4, 0.33 * s], [1.13, -0.36 + T, 0.35 * s]], [0.05 + t * 0.006, 0.042 + t * 0.006, 0.004], [0x9a7c50, 0xe0d0a8, 0xf0e6c8], 7);
    // Backenstacheln und Hörner
    for (let i = 0; i < 2; i++) strand('skin1', [[-0.02 - i * 0.05, -0.3 - i * 0.22, (0.56 - i * 0.06) * s], [-0.22 - i * 0.05, -0.38 - i * 0.25, (0.76 - i * 0.04) * s], [-0.42 - t * 0.05, -0.36 - i * 0.28, (0.84 - i * 0.03) * s]], [0.075, 0.05, 0.004], o.tips, 6);
    const h = [0.16, 0.42, 0.85][t - 1]; strand('skin', [[0.14, 0.78, 0.36 * s], [0.06, 0.92 + h * 0.3, (0.42 + h * 0.25) * s], [-0.12 - h * 0.1, 0.94 + h * 0.75, (0.45 + h * 0.42) * s], [-0.05 + h * 0.1, 0.96 + h * 1.12, (0.45 + h * 0.4) * s]], [0.1 + t * 0.015, 0.085 + t * 0.012, 0.05 + t * 0.008, 0.004], HORN, 9);
    const N = b.part(s > 0 ? 'earR' : 'earL', [0.06, 0.8, s * 0.17], 'head'), long = [1.12, 1, 0.95][t - 1], g = flesh(earShape(o, long)).geo; set(N, 'skin1', s > 0 ? g : mirror(g), [0.045, 0.875, s * 0.285], [s * 1.0, s * 0.18, 0.32], 0.185);
    if (t > 1 && s < 0) for (let i = 0; i < t; i++) N('metal', new THREE.TorusGeometry(0.024, 0.006, more(5), more(14)), 0xe0b04a, [0.03 - i * 0.01, 0.868 + i * 0.035, -0.31 - i * 0.05], [0.3, 0.2, 0], 1, 1, 1.25);
  }
  // Stachelkamm vom Scheitel bis in den Nacken, in der Mitte am längsten
  for (let i = 0; i < o.quills; i++) { const u = i / (o.quills - 1), a = 1.15 + u * 1.55, w = (i % 2 ? 1 : -1) * 0.05 * (o.quills > 7 ? 1.8 : 1), { p, n } = f.hit([Math.cos(a) * 1.2 - 0.1, Math.sin(a) * 1.2, w * 2]), l = (o.quill / R) * (0.55 + 0.6 * Math.sin(Math.PI * (0.15 + u * 0.75))); strand('skin1', [[p[0] - n[0] * 0.04, p[1] - n[1] * 0.04, p[2]], [p[0] + n[0] * l * 0.5 - l * 0.12, p[1] + n[1] * l * 0.55, p[2] + w * 0.6], [p[0] + n[0] * l * 0.8 - l * 0.55, p[1] + n[1] * l, p[2] + w * 1.6]], [0.07, 0.052, 0.004], o.tips, 6); }

  // Schwanz: aus einem Guss über beide Gelenke
  const T = b.part('tail', [-0.2, 0.38, 0]), T2 = b.part('tail2', [-0.42, 0.42, 0], 'tail'), W = bulk; hose(T, 'skin1', [[-0.07, 0.355, 0], [-0.18, 0.365, 0], [-0.31, 0.385, 0], [-0.44, 0.425, 0]], [0.08 * W, 0.07 * W, 0.053 * W, 0.041 * W], [o.skin, o.skin, blend(o.skin, o.dark, 0.5)], 10); hose(T2, 'skin1', [[-0.41, 0.415, 0], [-0.52, 0.46, 0], [-0.62, 0.53, 0], [-0.69, 0.62, 0]], [0.041 * W, 0.034 * W, 0.023 * W, 0.004], [blend(o.skin, o.dark, 0.5), o.dark], 9);
  for (let i = 0; i < 3; i++) hose(T2, 'skin1', [[-0.56 - i * 0.045, 0.5 + i * 0.05, 0], [-0.6 - i * 0.05, 0.56 + i * 0.05, 0], [-0.65 - i * 0.05 - t * 0.008, 0.59 + i * 0.055, 0]], [0.017, 0.012, 0.002], o.tips, 5);

  const hr: V3 = [0.17, 0.35, 0.265], hl: V3 = [0.14, 0.33, -0.275]; arm(A, 1, o, t, hr, true); pick(A, t, hr); arm(L, -1, o, t, hl, false);
  return { b, h: [0.98, 1.04, 1.12][t - 1], hipY: 0.32, gait: G({ reach: 0.2, stand: 0.43, lift: 0.12, bob: 0.035, lean: 0.16, roll: 0.09, twist: 0.2 }) };
}
const cache = new Map<Tier, () => CreepModel>();
/** Der neue Kobold in einer seiner drei Fassungen. */
export function kobold(t: Tier): CreepModel { let f = cache.get(t); if (!f) cache.set(t, (f = make('kobold', () => draw(t)))); return f(); }
