// Werkzeug für die neuen Gegner: weiche Schläuche, gefärbte Netze, Farben. Die Körper kommen aus `flesh.ts`, die Augen aus `eyes.ts`.
// Jeder Gegner hat eine eigene Datei mit einem `Entwurf`. In `entwurf.ts` stehen alle beisammen.
import * as THREE from 'three';
import { make } from './creeps.ts';
import type { Build, CreepModel, Draw } from './creeps.ts';
import { fine, more } from './models.ts';
import type { Mat } from './models.ts';
import { tube } from './flesh.ts';
import type { V3 } from './flesh.ts';
import type { CreepKind } from '../../shared/config.ts';

/** Fassung eines Gegners: Je später die Welle, desto stärker sieht er aus. */
export type Tier = 1 | 2 | 3;
/** `from`: ab welcher Welle jede Fassung kommt. `grown`: wie gross sie neben dem heutigen Modell ist. */
export interface Entwurf { names: string[]; from: number[]; grown: number[]; model: (t: Tier) => CreepModel }
/** Baut jede Fassung nur einmal und gibt danach Kopien heraus. */
export function models(kind: CreepKind, draw: (t: Tier) => Draw) { const cache = new Map<Tier, () => CreepModel>(); return (t: Tier): CreepModel => { let f = cache.get(t); if (!f) cache.set(t, (f = make(kind, () => draw(t)))); return f(); }; }

export type Add = ReturnType<Build['part']>;
export const O: V3 = [0, 0, 0];
/** Ringe und Teile je Ring für `flesh`, der eingestellten Feinheit angepasst. */
export const seg = (a: number, b: number): [number, number] => [Math.round(a * [0.3, 0.55, 1, 1.7][fine.q]), Math.round(b * [0.34, 0.6, 1, 1.6][fine.q])];
export const tone = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex(), blend = (a: number, b: number, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
/** Netz mit eigenen Farben an seinen Platz setzen. */
export const set = (add: Add, m: Mat, g: THREE.BufferGeometry, p: V3 = O, r: V3 = O, k: V3 | number = 1, lit = 1.12) => add(m, g, 0xffffff, p, r, k, 1, lit);
/** Schlauch durch Punkte: Glieder, Stacheln, Riemen. `rad` und `c` laufen vom ersten zum letzten Punkt. */
export const hose = (add: Add, m: Mat, pts: V3[], rad: number[], c: number[], n = 9, flat = 1, lit = 1.12) => set(add, m, tube(pts, rad, more(n, 0.6), c, [1], flat, Math.max(3, Math.round(pts.length * [1, 1.6, 2.6, 4][fine.q]))), O, O, 1, lit);
export const HORN = [0x3a2a22, 0x8a7458, 0xd8c8a0], CLAW = [0x2a1c18, 0x5a4438, 0xc0a884];
