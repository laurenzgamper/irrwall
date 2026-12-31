// Vereinfacht Netze: Ecken, die nahe beisammen liegen, fallen zusammen. Für Schatten und für die tiefste Grafikstufe reicht das.
import * as THREE from 'three';
import type { Shape } from './models.ts';

/** Kantenlänge der Würfel, in denen Ecken zusammenfallen. Eine Figur ist etwa 1 hoch. */
const CELL = 0.045;
export function thin(g: THREE.BufferGeometry, cell = CELL): THREE.BufferGeometry {
  const P = g.attributes.position, N = g.attributes.normal, M = g.attributes.aM, n = P.count, to = new Int32Array(n), keep: number[] = [], sum: number[] = [], cells = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    // Augen bleiben ganz, sonst schaut die Figur nicht mehr. Hart geknickte Flächen und andere Stoffe bleiben getrennt.
    const layer = M ? M.getX(i) : 0, key = layer > 9 ? 'e' + i : [Math.round(P.getX(i) / cell), Math.round(P.getY(i) / cell), Math.round(P.getZ(i) / cell), Math.round(N.getX(i)), Math.round(N.getY(i)), Math.round(N.getZ(i)), layer].join();
    let at = cells.get(key); if (at === undefined) { cells.set(key, (at = keep.length)); keep.push(i); sum.push(0, 0, 0, 0); } to[i] = at; sum[at * 4] += P.getX(i); sum[at * 4 + 1] += P.getY(i); sum[at * 4 + 2] += P.getZ(i); sum[at * 4 + 3]++;
  }
  // Was nach dem Zusammenlegen auf demselben Fleck liegt, spannt keine Fläche mehr auf.
  const spot = new Map<string, number>(), place = keep.map((_, q) => { const s = sum.slice(q * 4, q * 4 + 4), key = [0, 1, 2].map(d => Math.round(s[d] / s[3] / cell)).join() + (M && M.getX(keep[q]) > 9 ? 'e' + q : ''); let v = spot.get(key); if (v === undefined) spot.set(key, (v = q)); return v; });
  const I = g.index, count = I ? I.count : n, list: number[] = []; for (let i = 0; i < count; i += 3) { const a = to[I ? I.getX(i) : i], b = to[I ? I.getX(i + 1) : i + 1], c = to[I ? I.getX(i + 2) : i + 2]; if (place[a] !== place[b] && place[b] !== place[c] && place[a] !== place[c]) list.push(a, b, c); }
  if (list.length > count * 0.85 || !list.length) return g; const o = new THREE.BufferGeometry();
  for (const [name, at] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) { const z = at.itemSize, a = new (at.array.constructor as new (n: number) => THREE.TypedArray)(keep.length * z); keep.forEach((i, q) => { for (let d = 0; d < z; d++) a[q * z + d] = name === 'position' ? sum[place[q] * 4 + d] / sum[place[q] * 4 + 3] : at.array[i * z + d]; }); o.setAttribute(name, new THREE.BufferAttribute(a, z, at.normalized)); }
  o.setIndex(keep.length > 65535 ? new THREE.BufferAttribute(new Uint32Array(list), 1) : new THREE.BufferAttribute(new Uint16Array(list), 1)); return o;
}
export const thinned = (s: Shape): Shape => new Map([...s].map(([n, g]) => [n, thin(g)]));
