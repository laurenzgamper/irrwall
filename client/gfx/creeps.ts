// Die Gegner: Modelle mit Gelenken und ihr Gang. Blick entlang +X, Füsse bei y = 0, Höhe etwa 1.
// Die Füsse haften beim Auftreten am Boden. Knie, Hüfte, Kopf und Schwanz ergeben sich daraus.
import * as THREE from 'three';
import { Kit, Fine, fine, shapeOf, box, cyl, cone, ball, boulder, ringOf, more } from './models.ts';
import type { Mat } from './models.ts';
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
/** Augen mit dunklen Brauen. */
const eyes = (add: ReturnType<Build['part']>, x: number, y: number, z: number, r: number, c: number) => { for (const s of [-1, 1]) { add('glow', ball(r, 8, 6), c, [x, y, z * s], [0, 0, 0], 1, 1, 1.7); add('hide', box(r * 1.5, r * 0.7, r * 2.6), 0x3a1c24, [x - r * 0.2, y + r * 1.25, z * s], [s * -0.45, 0, -0.2]); } };
export interface Draw { b: Build; gait: Gait; h: number; hipY: number; fly?: boolean }
export const G = (g: Partial<Gait>): Gait => ({ reach: 0.2, stand: 0.45, lift: 0.1, bob: 0.03, lean: 0.12, roll: 0.06, sway: 0.02, twist: 0.12, rock: 0, ...g });

const DRAW: Record<CreepKind, () => Draw> = {
  kobold: () => {
    const b = new Build(), sk = 0xd9582f, dk = 0x9a331f, B = b.part('body', [0, 0.32, 0], ''), H = b.part('head', [0.06, 0.62, 0]), A = b.part('armR', [0.02, 0.54, 0.24]), L = b.part('armL', [0.02, 0.54, -0.24]);
    b.leg('legR', 0, 0.3, 0.12, 0.085, 0, sk, dk, 0x2a1418); b.leg('legL', 0, 0.3, -0.12, 0.085, Math.PI, sk, dk, 0x2a1418);
    B('hide', ball(0.25), 0x2f66a8, [-0.02, 0.44, 0], [0, 0, -0.25], [0.95, 1.05, 1.05]); B('hide', ball(0.19), 0xf0b078, [0.09, 0.42, 0], [0, 0, 0], [0.8, 1, 0.85]); B('metal', new THREE.TorusGeometry(0.23, 0.035, more(6), more(16)), 0xffc84a, [-0.01, 0.33, 0], [1.57, 0, 0]); B('hide', box(0.09, 0.1, 0.09), 0x5a3420, [-0.1, 0.32, 0.22], [0, 0.3, 0]);
    H('hide', ball(0.22), sk, [0.13, 0.75, 0], [0, 0, 0], [1.1, 0.92, 1]); H('hide', cone(0.13, 0.32, 8), 0xef7a48, [0.39, 0.69, 0], [0, 0, -1.65]); H('hide', ball(0.045, 8, 6), 0x3a1420, [0.55, 0.69, 0]); for (let i = 0; i < 4; i++) H('hide', cone(0.045 - i * 0.004, 0.15, 5), dk, [0.16 - i * 0.09, 0.95 - i * 0.035, 0], [0, 0, 0.5 + i * 0.2]);
    for (const s of [-1, 1]) { const E = b.part(s > 0 ? 'earR' : 'earL', [0.06, 0.8, s * 0.17], 'head'); E('hide', cone(0.1, 0.36, 5), 0xc24a2a, [0.02, 0.88, s * 0.25], [s * 1.05, 0, 0.5]); E('hide', cone(0.055, 0.25, 5), 0xf09a78, [0.05, 0.88, s * 0.25], [s * 1.05, 0, 0.5]); H('hide', cone(0.03, 0.09, 5), 0xffffff, [0.4, 0.61, s * 0.06], [3.14, 0, 0]); } eyes(H, 0.3, 0.8, 0.1, 0.05, 0xffe25a);
    const T = b.part('tail', [-0.2, 0.38, 0]), T2 = b.part('tail2', [-0.42, 0.42, 0], 'tail'); T('hide', cone(0.09, 0.3, 7), dk, [-0.32, 0.4, 0], [0, 0, 1.4]); T('hide', ball(0.085, 8, 6), dk, [-0.2, 0.38, 0]); T2('hide', cone(0.06, 0.3, 6), dk, [-0.55, 0.47, 0], [0, 0, 1.2]);
    A('hide', cyl(0.06, 0.05, 0.3, 7), sk, [0.08, 0.42, 0.26], [0, 0, 0.6]); A('hide', ball(0.065, 8, 6), dk, [0.17, 0.31, 0.27]); A('wood', cyl(0.025, 0.03, 0.72, 6), 0xffd9a0, [0.19, 0.5, 0.28], [0, 0, -0.2]); A('metal', cone(0.055, 0.34, 5), 0xdfe6f6, [0.36, 0.82, 0.28], [0, 0, -1.9]); A('metal', cone(0.055, 0.26, 5), 0xdfe6f6, [0.11, 0.88, 0.28], [0, 0, 1.4]);
    L('hide', cyl(0.06, 0.05, 0.3, 7), sk, [0.07, 0.42, -0.26], [0, 0, 0.5]); L('hide', ball(0.065, 8, 6), dk, [0.15, 0.3, -0.27]);
    return { b, h: 0.95, hipY: 0.32, gait: G({ reach: 0.2, stand: 0.43, lift: 0.12, bob: 0.035, lean: 0.16, roll: 0.09, twist: 0.2 }) };
  },
  imp: () => {
    const b = new Build(), sk = 0x63c23c, B = b.part('body', [0, 0.2, 0], ''), H = b.part('head', [0.02, 0.38, 0]), C = b.part('hat', [-0.02, 0.62, 0], 'head'), C2 = b.part('hat2', [-0.09, 0.82, 0], 'hat');
    b.leg('legR', 0, 0.2, 0.095, 0.066, 0, sk, 0x6a3a1e); b.leg('legL', 0, 0.2, -0.095, 0.066, Math.PI, sk, 0x6a3a1e);
    B('hide', ball(0.21), 0x8a4fc0, [0, 0.31, 0], [0, 0, 0], [1, 0.95, 1.08]); B('hide', new THREE.TorusGeometry(0.19, 0.03, more(6), more(16)), 0x4a2a1a, [0, 0.27, 0], [1.57, 0, 0]); B('metal', box(0.03, 0.07, 0.08), 0xffc84a, [0.2, 0.27, 0]);
    H('hide', ball(0.2), sk, [0.06, 0.5, 0], [0, 0, 0], [1.05, 0.85, 1.1]); H('hide', cone(0.055, 0.16, 6), 0x7bdc4c, [0.28, 0.48, 0], [0, 0, -1.5]); H('hide', box(0.03, 0.025, 0.16), 0x2a3a14, [0.245, 0.4, 0], [0.1, 0, 0]); for (const s of [-1, 1]) { const E = b.part(s > 0 ? 'earR' : 'earL', [0.03, 0.52, s * 0.18], 'head'); E('hide', cone(0.06, 0.24, 5), sk, [0.02, 0.53, s * 0.28], [s * 1.35, 0, 0]); H('hide', cone(0.018, 0.05, 4), 0xffffff, [0.245, 0.4, s * 0.05], [3.14, 0, 0]); } eyes(H, 0.23, 0.55, 0.085, 0.045, 0xfff06a);
    C('cloth', cone(0.24, 0.3, 9), 0xe8281e, [-0.03, 0.72, 0], [0, 0, 0.2], 1, 1, 1.2); C('hide', new THREE.TorusGeometry(0.2, 0.035, more(6), more(16)), 0xfff2e0, [0, 0.61, 0], [1.57, 0.1, 0]); C2('cloth', cone(0.115, 0.3, 8), 0xe8281e, [-0.14, 0.93, 0], [0, 0, 0.5], 1, 1, 1.2); C2('hide', ball(0.07, 8, 6), 0xffffff, [-0.22, 1.05, 0]);
    for (const s of [-1, 1]) { const A = b.part(s > 0 ? 'armR' : 'armL', [0.01, 0.39, s * 0.17]); A('hide', cyl(0.042, 0.034, 0.2, 6), 0x8a4fc0, [0.05, 0.31, s * 0.2], [s * -0.3, 0, 0.5]); A('hide', ball(0.05, 7, 5), sk, [0.1, 0.22, s * 0.22]); }
    return { b, h: 0.78, hipY: 0.2, gait: G({ reach: 0.15, stand: 0.4, lift: 0.1, bob: 0.05, lean: 0.14, roll: 0.13, twist: 0.24 }) };
  },
  wolf: () => {
    const b = new Build(), f = 0x5a78b8, d = 0x35467e, B = b.part('body', [0, 0.5, 0], ''), R = b.part('rump', [-0.06, 0.52, 0]), H = b.part('head', [0.3, 0.62, 0]), J = b.part('jaw', [0.46, 0.59, 0], 'head'), T = b.part('tail', [-0.4, 0.56, 0], 'rump'), T2 = b.part('tail2', [-0.6, 0.64, 0], 'tail');
    B('hide', ball(0.25), 0x7d9ad8, [0.15, 0.52, 0], [0, 0, 0], [1.1, 1.08, 0.95]); B('hide', ball(0.23), f, [0, 0.5, 0], [0, 0, 0], [1.2, 0.95, 0.85]); R('hide', ball(0.22), f, [-0.24, 0.5, 0], [0, 0, 0.1], [1.2, 0.95, 0.88]); R('hide', ball(0.17), f, [-0.08, 0.5, 0], [0, 0, 0], [1.3, 1.1, 1]);
    for (let i = 0; i < 6; i++) (i < 3 ? B : R)('hide', cone(0.085 - i * 0.006, 0.26, 5), i % 2 ? 0xa9c2f4 : d, [0.24 - i * 0.12, 0.72 - i * 0.025, (i % 2 ? 1 : -1) * 0.04], [0, 0, 0.75]); for (let i = 0; i < 5; i++) { const a = -1 + i * 0.5; B('hide', cone(0.06, 0.2, 5), 0xa9c2f4, [0.28 + Math.cos(a) * 0.04, 0.48 + Math.abs(a) * 0.05, Math.sin(a) * 0.19], [a * 0.8, 0, 2.6]); }
    H('hide', ball(0.17), f, [0.42, 0.66, 0], [0, 0, 0], [1.1, 0.92, 0.95]); H('hide', cone(0.1, 0.32, 7), 0x9db8f0, [0.63, 0.625, 0], [0, 0, -1.62]); H('hide', ball(0.04, 8, 6), 0x1a1020, [0.78, 0.62, 0]); J('hide', cone(0.07, 0.24, 6), 0x7d9ad8, [0.59, 0.56, 0], [0, 0, -1.75]); J('hide', box(0.13, 0.015, 0.05), 0xd0405a, [0.6, 0.578, 0], [0, 0, -0.12]);
    for (const s of [-1, 1]) { const E = b.part(s > 0 ? 'earR' : 'earL', [0.36, 0.78, s * 0.09], 'head'); E('hide', cone(0.075, 0.24, 5), d, [0.35, 0.88, s * 0.1], [s * 0.25, 0, 0.2]); H('hide', cone(0.02, 0.09, 5), 0xffffff, [0.68, 0.545, s * 0.045], [3.14, 0, 0]); } eyes(H, 0.52, 0.71, 0.09, 0.036, 0xffa01e);
    T('hide', cone(0.11, 0.3, 7), 0x8fabe8, [-0.5, 0.6, 0], [0, 0, 1.2]); T('hide', ball(0.09, 8, 6), 0x8fabe8, [-0.42, 0.57, 0]); T2('hide', cone(0.095, 0.34, 6), 0xc8daff, [-0.74, 0.7, 0], [0, 0, 1.15]); T2('hide', ball(0.09, 8, 6), 0x8fabe8, [-0.6, 0.64, 0]);
    b.leg('legR', 0.2, 0.46, 0.12, 0.066, 0, f, d, 0x1a1020, -1); b.leg('legL', 0.2, 0.46, -0.12, 0.066, 0.75, f, d, 0x1a1020, -1); b.leg('hindR', -0.28, 0.46, 0.12, 0.074, 3.1, f, d, 0x1a1020, -1); b.leg('hindL', -0.28, 0.46, -0.12, 0.074, 3.8, f, d, 0x1a1020, -1);
    return { b, h: 0.86, hipY: 0.5, gait: G({ reach: 0.27, stand: 0.34, lift: 0.14, bob: 0.06, lean: 0.03, roll: 0.03, twist: 0.02, rock: 0.15 }) };
  },
  troll: () => {
    const b = new Build(), sk = 0x3fa06a, d = 0x25684c, B = b.part('body', [0, 0.42, 0], ''), C = b.part('chest', [-0.02, 0.66, 0]), H = b.part('head', [0.18, 0.96, 0], 'chest'), A = b.part('armR', [0, 0.92, 0.4], 'chest'), L = b.part('armL', [0, 0.92, -0.4], 'chest');
    b.leg('legR', 0, 0.4, 0.2, 0.14, 0, sk, d, 0xe8dcc0); b.leg('legL', 0, 0.4, -0.2, 0.14, Math.PI, sk, d, 0xe8dcc0);
    B('hide', cyl(0.36, 0.44, 0.24, 9), 0x8a4a24, [0, 0.42, 0], [0, 0, 0], [1, 1, 1.05]); B('metal', ball(0.08, 8, 6), 0xffc84a, [0.4, 0.46, 0]); ringOf(9, a => B('hide', cone(0.07, 0.2, 4), 0x6a3418, [Math.cos(a) * 0.38, 0.3, Math.sin(a) * 0.4], [3.14, a, 0])); C('hide', ball(0.38), sk, [-0.04, 0.72, 0], [0, 0, -0.35], [1, 1.12, 1.22]); C('hide', ball(0.27), 0x9ed890, [0.16, 0.6, 0], [0, 0, 0], [0.9, 1, 1]);
    for (const [x, y, z, r] of [[-0.3, 1.0, 0.12, 0.16], [-0.34, 0.82, -0.16, 0.18], [-0.14, 1.12, -0.1, 0.13]]) C('rock', boulder(r, (x * 90) | 0, 1), 0xe6dcff, [x, y, z]);
    H('hide', ball(0.23), sk, [0.32, 1.0, 0], [0, 0, 0], [1.1, 0.95, 1]); H('hide', cone(0.07, 0.24, 6), 0x5cc184, [0.6, 0.98, 0], [0, 0, -1.9]); H('hide', box(0.16, 0.09, 0.3), d, [0.46, 0.86, 0]); for (const s of [-1, 1]) { H('hide', cone(0.04, 0.2, 6), 0xfff2d0, [0.54, 0.96, s * 0.12], [0, 0, -0.1]); const E = b.part(s > 0 ? 'earR' : 'earL', [0.26, 1.05, s * 0.2], 'head'); E('hide', cone(0.07, 0.34, 5), 0x5cc184, [0.24, 1.06, s * 0.32], [s * 1.3, 0, 0.4]); } H('hide', cone(0.12, 0.4, 5), 0xf0641e, [0.18, 1.28, 0], [0, 0, 0.4]); H('hide', cone(0.09, 0.3, 5), 0xf0641e, [0.06, 1.22, 0.05], [0.2, 0, 0.8]); eyes(H, 0.51, 1.06, 0.09, 0.04, 0xff6a1e);
    A('hide', ball(0.16, 9, 7), sk, [0, 0.92, 0.42]); A('hide', cyl(0.13, 0.1, 0.5, 8), sk, [0.05, 0.7, 0.44], [0, 0, 0.25]); A('hide', ball(0.13, 9, 7), d, [0.13, 0.42, 0.44]); A('wood', cyl(0.14, 0.06, 0.9, 8), 0xd8925a, [0.36, 0.64, 0.44], [0, 0, -1.05], 1, 0.6); ringOf(4, a => A('metal', cone(0.035, 0.12, 5), 0xe6ecff, [0.64, 0.8 + Math.sin(a) * 0.13, 0.44 + Math.cos(a) * 0.14], [a, 0, 0]));
    L('hide', ball(0.16, 9, 7), sk, [0, 0.92, -0.42]); L('hide', cyl(0.13, 0.1, 0.5, 8), sk, [0.05, 0.7, -0.44], [0, 0, 0.25]); L('hide', ball(0.14, 9, 7), d, [0.13, 0.4, -0.44]);
    return { b, h: 1.3, hipY: 0.42, gait: G({ reach: 0.25, stand: 0.6, lift: 0.1, bob: 0.03, lean: 0.12, roll: 0.13, sway: 0.05, twist: 0.2 }) };
  },
  harpy: () => {
    const b = new Build(), f = 0xb046e0, B = b.part('body', [0, 0.5, 0], ''), H = b.part('head', [0.04, 0.62, 0]);
    B('hide', ball(0.19), 0xf0b0a0, [0, 0.42, 0], [0, 0, -0.3], [0.95, 1.3, 0.95]); B('hide', ball(0.2), f, [-0.04, 0.32, 0], [0, 0, -0.3], [1, 1, 1]); ringOf(8, a => B('hide', cone(0.05, 0.16, 4), 0xd06af4, [Math.cos(a) * 0.13, 0.55, Math.sin(a) * 0.14], [Math.sin(a) * 0.6, 0, 2.9 - Math.cos(a) * 0.4]));
    H('hide', ball(0.16), 0xf4bcae, [0.12, 0.74, 0]); for (let i = 0; i < 5; i++) H('hide', cone(0.07, 0.34, 5), i % 2 ? 0xff5aa0 : 0x7a22c0, [-0.02 - i * 0.03, 0.88 - i * 0.05, (i - 2) * 0.06], [(i - 2) * 0.25, 0, 0.9]); H('hide', cone(0.045, 0.16, 5), 0xffc01e, [0.29, 0.71, 0], [0, 0, -1.8]); eyes(H, 0.24, 0.78, 0.065, 0.032, 0xfff06a);
    const T = b.part('tail', [-0.16, 0.3, 0]); for (const s of [-1, 0, 1]) T('hide', cone(0.07, 0.44, 5), s ? f : 0x7a22c0, [-0.34, 0.24, s * 0.08], [s * 0.25, 0, 1.9]);
    for (const s of [-1, 1]) {
      const n = s > 0 ? 'R' : 'L', K = b.part('leg' + n, [-0.03, 0.24, s * 0.09]), W = b.part('wing' + n, [-0.03, 0.55, s * 0.1]), W2 = b.part('tip' + n, [-0.05, 0.57, s * 0.46], 'wing' + n);
      K('hide', cyl(0.045, 0.024, 0.2, 6), 0xffc01e, [-0.04, 0.15, s * 0.09], [0, 0, 0.12]); for (const t of [-1, 0, 1]) K('hide', cone(0.02, 0.1, 4), 0xe89a10, [-0.005, 0.045, s * 0.09 + t * 0.028], [t * 0.5, 0, 2.5]);
      for (let i = 0; i < 7; i++) (i < 4 ? W : W2)('hide', cone(0.085, 0.42 + i * 0.075, 4), i % 2 ? 0xd06af4 : 0x8a2ed0, [-0.11 - i * 0.035, 0.53, s * (0.22 + i * 0.1)], [s * (1.45 - i * 0.02), 0, 0.12 + i * 0.09], [1.25, 1, 0.3]); for (let i = 0; i < 5; i++) (i < 3 ? W : W2)('hide', ball(0.062 - i * 0.007, 7, 5), i % 2 ? 0x9a3ad8 : 0xc45aec, [-0.045 - i * 0.012, 0.56, s * (0.14 + i * 0.13)], [0, 0, 0], [0.9, 0.7, 1.5]);
    }
    return { b, h: 0.9, hipY: 0.5, fly: true, gait: G({ bob: 0.1 }) };
  },
  ogre: () => brute(false),
  king: () => brute(true),
};
/** Oger und Moorkönig: schwer, breitbeinig, mit wippendem Bauch. */
function brute(K: boolean): Draw {
  const b = new Build(), sk = K ? 0x1fa08c : 0xe08a4a, d = K ? 0x0f5e64 : 0xa04e2a, B = b.part('body', [0, 0.52, 0], ''), C = b.part('chest', [-0.02, 0.8, 0]), U = b.part('belly', [0.05, 0.82, 0], 'chest'), H = b.part('head', [0.16, 1.32, 0], 'chest'), A = b.part('armR', [0, 1.14, 0.6], 'chest'), L = b.part('armL', [0, 1.14, -0.6], 'chest');
  b.leg('legR', 0, 0.5, 0.28, 0.19, 0, sk, d, 0xf4e8d0); b.leg('legL', 0, 0.5, -0.28, 0.19, Math.PI, sk, d, 0xf4e8d0);
  B('hide', cyl(0.55, 0.58, 0.26, 12), K ? 0x5a1e6a : 0x7a3a1c, [0, 0.55, 0], [0, 0, 0], [1, 1, 1.04]); B('metal', cyl(0.17, 0.17, 0.08, 10), 0xffc84a, [0.57, 0.6, 0], [0, 0, 1.57]); ringOf(11, a => B('hide', cone(0.1, 0.3, 4), K ? 0x431452 : 0x5e2a12, [Math.cos(a) * 0.52, 0.37, Math.sin(a) * 0.55], [3.14, a, 0]));
  C('hide', ball(0.56, 18, 13), sk, [0, 0.88, 0], [0, 0, -0.12], [1, 1.02, 1.12]); U('hide', ball(0.47, 16, 12), K ? 0x8fe6c0 : 0xffcf9a, [0.15, 0.8, 0], [0, 0, 0], [0.95, 0.95, 1]); U('hide', ball(0.03, 6, 5), d, [0.6, 0.76, 0]);
  H('hide', ball(0.3, 14, 10), sk, [0.3, 1.46, 0], [0, 0, 0], [1.05, 0.95, 1]); H('hide', box(0.24, 0.15, 0.42), sk, [0.5, 1.3, 0]); H('hide', ball(0.075, 8, 6), d, [0.62, 1.44, 0]); H('hide', box(0.03, 0.03, 0.3), 0x3a1410, [0.625, 1.33, 0]); eyes(H, 0.54, 1.54, 0.11, 0.05, K ? 0xa8ff3a : 0xffe25a);
  for (const s of [-1, 1]) { H('hide', cone(0.055, 0.26, 6), 0xfff2d0, [0.6, 1.44, s * 0.16], [0, 0, -0.1]); const E = b.part(s > 0 ? 'earR' : 'earL', [0.24, 1.5, s * 0.27], 'head'); E('hide', cone(0.075, 0.26, 5), sk, [0.2, 1.52, s * 0.37], [s * 1.35, 0, 0.3]); const S = s > 0 ? A : L; S('metal', ball(0.26, 10, 7), K ? 0xffc84a : 0x9aa4bc, [-0.02, 1.22, s * 0.52], [0, 0, 0], [1, 0.7, 1]); for (let i = 0; i < 3; i++) S('metal', cone(0.055, 0.22, 5), 0xf4f0ff, [-0.14 + i * 0.13, 1.42, s * 0.58], [s * 0.35, 0, 0]); }
  if (K) {
    ringOf(7, a => H('metal', cone(0.075, 0.4, 5), 0xffc02a, [0.24 + Math.cos(a) * 0.24, 1.88, Math.sin(a) * 0.24], [Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24], 1, 1, 1.2)); H('metal', cyl(0.27, 0.27, 0.13, 14), 0xffc02a, [0.24, 1.7, 0], [0, 0, 0], 1, 1, 1.2); H('glow', new THREE.OctahedronGeometry(0.075), 0xff3a6a, [0.53, 1.72, 0], [0, 0, 0], 1, 1, 1.8);
    const g = new THREE.PlaneGeometry(1.2, 1.35, 8, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (Math.cos(p.getX(i) * 2.6) - 1) * 0.62 + (0.7 - p.getY(i)) * 0.16 + Math.sin(p.getX(i) * 14) * 0.035 * (0.7 - p.getY(i))); g.computeVertexNormals(); b.part('cape', [-0.4, 1.42, 0], 'chest')('cloth', g, 0xa01848, [-0.68, 0.78, 0], [0, -1.57, 0], 1, 1, 1.15);
  } else { H('hide', cone(0.11, 0.34, 7), 0xfff2d0, [0.38, 1.84, 0], [0, 0, -0.25]); H('hide', cone(0.12, 0.34, 6), 0x5a2414, [0.05, 1.68, 0], [0, 0, 1.0]); }
  A('hide', cyl(0.18, 0.15, 0.62, 9), sk, [0.06, 0.86, 0.62], [0, 0, 0.25]); A('hide', ball(0.18, 9, 7), d, [0.16, 0.52, 0.62]); A('wood', cyl(0.22, 0.08, 1.25, 9), 0xb8784a, [0.5, 0.82, 0.62], [0, 0, -1.0], 1, 0.8); for (const o of [0.62, 0.86]) A('metal', cyl(0.215 - (0.86 - o) * 0.2, 0.19 - (0.86 - o) * 0.2, 0.09, 9), K ? 0xffc84a : 0x9aa4bc, [0.16 + o * 0.86, 0.52 + o * 0.55, 0.62], [0, 0, -1.0]);
  L('hide', cyl(0.18, 0.15, 0.62, 9), sk, [0.06, 0.86, -0.62], [0, 0, 0.25]); L('hide', ball(0.19, 9, 7), d, [0.16, 0.5, -0.62]);
  return { b, h: K ? 2.15 : 1.8, hipY: 0.52, gait: G({ reach: 0.31, stand: 0.64, lift: 0.13, bob: 0.035, lean: 0.07, roll: 0.13, sway: 0.08, twist: 0.17 }) };
}

const cache = new Map<CreepKind, () => CreepModel>();
export function creep(kind: CreepKind): CreepModel { let f = cache.get(kind); if (!f) cache.set(kind, (f = make(kind, DRAW[kind]))); return f(); }
const figures = (d: Draw) => [...d.b.kits].map(([n, k]) => [n, k.k.figure(n)] as const);
/** Was der Hintergrund baut (`smith.ts`): den groben Gegner mit allen Gelenken, oder nur seine Netze in einer Feinheit. */
export const sketchCreep = (kind: CreepKind, draw = DRAW[kind]) => { const D = draw(); return { D, F: figures(D) }; }, shapeCreep = (kind: CreepKind, q: number) => { const keep = fine.q; fine.q = q; try { return shapeOf(sketchCreep(kind).F.map(f => f[1])); } finally { fine.q = keep; } };
export const creepKnown = (kind: CreepKind) => cache.has(kind);
/** Übernimmt einen Gegner aus dem Hintergrund. */
export function learnCreep(kind: CreepKind, d: ReturnType<typeof sketchCreep>) { if (!cache.has(kind)) cache.set(kind, make(kind, DRAW[kind], d)); }
/** Baut aus einer Zeichnung ein bewegliches Modell. Entwürfe mit eigener Zeichnung entstehen immer hier, der Hintergrund kennt sie nicht. */
export function make(kind: CreepKind, draw: () => Draw, done?: ReturnType<typeof sketchCreep>): () => CreepModel {
  const { D, F } = done ?? sketchCreep(kind, draw), fein = new Fine(() => shapeOf(sketchCreep(kind, draw).F.map(q => q[1])), draw === DRAW[kind] ? { kind, level: 0, owner: 0 } : undefined), K = D.b.kits;
  return () => {
    const root = new THREE.Group(), J: Record<string, THREE.Object3D> = {}; root.userData.fine = fein;
    for (const [n, g] of F) { const o = new THREE.Group(), { at, up } = K.get(n)!, U = up ? K.get(up)!.at : [0, 0, 0]; o.add(...g.clone().children); o.position.set(at[0] - U[0], at[1] - U[1], at[2] - U[2]); J[n] = o; } for (const [n] of F) (J[K.get(n)!.up] ?? root).add(J[n]);
    const legs = D.b.legs.map(l => ({ ...l, hip: J[l.name], knee: J[l.name + 'k'], foot: J[l.name + 'f'], a: l.r * 0.6, l: (l.y - l.r * 0.6) * 0.545 })), m: CreepModel = { root, J, legs, hipY: D.hipY, gait: D.gait, h: D.h, fly: !!D.fly, kind }; walk(m, { step: 0, go: 0, turn: 0, hurt: 0, t: 0, id: 0 }); return m;
  };
}
/** Wie weit der Schritt je Feld Weg vorrückt, damit die Füsse nicht rutschen. */
export const pace = (m: CreepModel, scale: number) => (Math.PI * m.gait.stand) / (m.gait.reach * scale);
/** `step` ist der Winkel im Schritt, `go` 0 bis 1 das Tempo, `turn` die Kurve, `hurt` der letzte Treffer, `t` die Zeit in Sekunden. */
export interface Motion { step: number; go: number; turn: number; hurt: number; t: number; id: number }
/** Setzt alle Gelenke. */
export function walk(m: CreepModel, q: Motion) {
  const { J } = m, g = m.gait, { go, t, id } = q, ph = q.step, mid = Math.PI * g.stand, B = J.body, idle = 1 - go, breath = Math.sin(t * 2.2 + id) * 0.012, hit = q.hurt * q.hurt;
  if (m.fly) {
    // Flügel: schneller Schlag nach unten, langsam wieder hoch, die Spitzen hängen nach
    const beat = t * 9.5 + id * 1.7, w = beat + 0.4 * Math.sin(beat), power = 0.72 + 0.28 * Math.sin(t * 0.9 + id * 2.1), flap = Math.sin(w) * 0.85 * power, lag = Math.sin(w - 0.95) * 0.75 * power;
    B.position.y = m.hipY - Math.sin(w - 0.5) * g.bob * power; B.rotation.set(Math.max(-0.5, Math.min(0.5, -q.turn * 0.5)), 0, -0.16 * go + Math.sin(w - 0.9) * 0.05 + hit * 0.5);
    for (const [n, s] of [['R', 1], ['L', -1]] as const) { J['wing' + n].rotation.set(-s * (flap + 0.18), s * -0.12 * Math.cos(w), 0); J['tip' + n].rotation.set(-s * (lag - 0.1), 0, 0); J['leg' + n].rotation.z = -0.35 * go + Math.sin(w - 1.6 + s * 0.3) * 0.16; }
    J.head.rotation.set(0, look(t, id) * 0.6, -B.rotation.z * 0.8 + Math.sin(w - 1.3) * 0.05); J.tail.rotation.set(0, Math.sin(t * 2.6 + id) * 0.18, Math.sin(w - 1.8) * 0.16); return;
  }
  // Rumpf: über dem stehenden Bein am höchsten beim Gehen, am tiefsten beim Rennen
  const run = g.stand < 0.5, two = Math.cos(2 * (ph - mid)), side = Math.sin(ph - mid + Math.PI / 2), four = m.legs.length > 2, bob = (four ? Math.cos(ph - mid - Math.PI * 0.55) : run ? -two : two) * g.bob * go;
  B.position.set(0, m.hipY + bob - (run ? 0.02 * go : 0) + breath * idle, side * g.sway * go); const pitch = -g.lean * go - Math.cos(ph - mid) * g.rock * go + (four ? 0 : two * 0.025 * go) + hit * 0.42;
  B.rotation.set(-side * g.roll * go - Math.max(-0.3, Math.min(0.3, q.turn * 0.22)), Math.cos(ph) * g.twist * -0.5 * go, pitch);
  if (J.chest) { J.chest.rotation.set(side * g.roll * 0.45 * go, Math.cos(ph) * g.twist * go, Math.sin(2 * ph - 0.5) * 0.025 * go + breath * 2 * idle); }
  if (J.rump) J.rump.rotation.z = Math.cos(ph - mid) * 0.3 * go; if (J.jaw) J.jaw.rotation.z = -0.12 - Math.max(0, Math.sin(t * 5 + id)) * 0.18 * go - hit * 0.4;
  if (J.belly) { const w = Math.sin(2 * ph - 1.1) * 0.035 * go; J.belly.scale.set(1 + w, 1 - w * 1.2 + breath, 1 + w * 0.6); J.belly.position.y = 0.02 - w * 0.6; }
  J.head.rotation.set(side * g.roll * 0.6 * go, -B.rotation.y * 0.8 - (J.chest?.rotation.y ?? 0) * 0.7 + look(t, id) * (0.35 + 0.4 * idle), -pitch * 0.75 + Math.sin(2 * ph - 0.9) * 0.05 * go + hit * 0.35);
  for (const [n, s] of [['R', 1], ['L', -1]] as const) {
    const a = J['arm' + n], e = J['ear' + n]; if (a) a.rotation.set(s * (-0.08 - hit * 0.6), 0, -Math.cos(ph - 0.25) * s * (run ? 0.75 : 0.5) * go + 0.12 * go + Math.sin(t * 1.7 + id + s) * 0.05 * idle + hit * 0.5);
    if (e) e.rotation.set(s * Math.sin(2 * ph - 1.4) * -0.16 * go, 0, Math.sin(2 * ph - 1.2) * 0.12 * go + (Math.sin(t * 1.3 + id * 3 + s) > 0.93 ? 0.25 : 0));
  }
  if (J.tail) { J.tail.rotation.set(0, Math.sin(ph - 0.8) * 0.3 * go + Math.sin(t * 1.9 + id) * 0.25 * idle - q.turn * 0.25, Math.sin(2 * ph - 0.8) * 0.12 * go + (four ? -0.15 * go : 0)); J.tail2.rotation.set(0, Math.sin(ph - 1.8) * 0.45 * go + Math.sin(t * 1.9 + id - 0.9) * 0.35 * idle - q.turn * 0.35, Math.sin(2 * ph - 1.9) * 0.2 * go); }
  if (J.hat) { J.hat.rotation.z = Math.sin(2 * ph - 0.9) * 0.1 * go + 0.1 * go; J.hat2.rotation.set(Math.sin(ph - 1.2) * 0.3 * go, 0, Math.sin(2 * ph - 1.7) * 0.35 * go + 0.25 * go); }
  if (J.cape) J.cape.rotation.z = -0.16 * go + Math.sin(ph * 2 - 1.2) * 0.05 * go + Math.sin(t * 1.6) * 0.03;
  for (const l of m.legs) {
    const u = frac((ph + l.phase) / TAU), A = g.reach * go; let x: number, y = 0, toe: number;
    if (u < g.stand) { const k = u / g.stand, off = Math.max(0, (k - 0.68) / 0.32); x = A * (1 - 2 * k); toe = k < 0.18 ? 0.4 * (1 - k / 0.18) : -0.75 * off; y = l.r * 0.55 * off; }                      // steht, rollt ab
    else { const k = (u - g.stand) / (1 - g.stand); x = -A + 2 * A * soft(k); y = g.lift * Math.sin(Math.PI * Math.min(1, k * 1.08) ** 0.85) + l.r * 0.55 * (1 - k); toe = -0.75 + 1.15 * soft(k); }           // schwingt nach vorn
    y *= go; toe *= go; const hy = l.y + bob, dy = l.a + y - hy, dx = x - B.rotation.z * 0.1, D = Math.min(2 * l.l - 0.002, Math.hypot(dx, dy)), aim = Math.atan2(dx, -dy), k1 = Math.acos(Math.min(1, D / (2 * l.l)));
    l.hip.position.set(l.x, hy, l.z + side * g.sway * 0.5 * go); l.hip.rotation.z = aim + l.bend * k1; l.knee.rotation.z = -2 * l.bend * k1; l.foot.rotation.z = -(aim - l.bend * k1) + toe;
  }
}
/** Unregelmässiges Umherschauen. */
const look = (t: number, id: number) => Math.sin(t * 0.83 + id * 1.7) * Math.sin(t * 0.37 + id * 2.9);
