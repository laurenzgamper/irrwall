// Verschickt gebaute Modelle zwischen dem Hintergrund (`smith.ts`) und dem Spiel. Netze wandern ohne Kopie, Baukästen bleiben zurück.
import * as THREE from 'three';
import { Kit, mats, uber } from './models.ts';

type Box = { $: 'geo'; at: [string, THREE.TypedArray, number, boolean][]; index: THREE.TypedArray | null } | { $: 'group'; kids: [string, unknown][] } | { $: 'map'; list: [unknown, unknown][] } | { $: 'plain'; v: Record<string, unknown> };
/** Zerlegt ein Modell in Zahlenfelder. `move` sammelt, was ohne Kopie hinübergeht. */
export function pack(v: unknown, move: Set<ArrayBufferLike>): unknown {
  if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v; if (v instanceof Kit) return undefined; if (Array.isArray(v)) return v.map(q => pack(q, move));
  if (v instanceof THREE.BufferGeometry) { const own = (a: THREE.TypedArray) => { move.add(a.buffer); return a; }; return { $: 'geo', at: Object.entries(v.attributes as Record<string, THREE.BufferAttribute>).map(([n, a]) => [n, own(a.array as THREE.TypedArray), a.itemSize, a.normalized]), index: v.index ? own(v.index.array as THREE.TypedArray) : null } satisfies Box; }
  if (v instanceof THREE.Group) return { $: 'group', kids: v.children.map(o => [o.name, pack((o as THREE.Mesh).geometry, move)]) } satisfies Box;
  if (v instanceof Map) return { $: 'map', list: [...v].map(([k, q]) => [k, pack(q, move)]) } satisfies Box;
  return { $: 'plain', v: Object.fromEntries(Object.entries(v).map(([k, q]) => [k, pack(q, move)])) } satisfies Box;
}
/** Setzt es wieder zusammen. Der Name eines Netzes sagt, ob es fest («/s») oder leuchtend («/l») ist, wie in `Kit.figure`. */
export function unpack(v: unknown): unknown {
  if (v === null || typeof v !== 'object') return v; if (Array.isArray(v)) return v.map(unpack); const b = v as Box;
  if (b.$ === 'geo') { const g = new THREE.BufferGeometry(); for (const [n, a, size, norm] of b.at) g.setAttribute(n, new THREE.BufferAttribute(a, size, norm)); if (b.index) g.setIndex(new THREE.BufferAttribute(b.index, 1)); return g; }
  if (b.$ === 'group') { const g = new THREE.Group(); for (const [name, q] of b.kids) { const firm = name.endsWith('/s'), o = new THREE.Mesh(unpack(q) as THREE.BufferGeometry, firm ? uber : mats.aura); o.name = name; o.castShadow = o.receiveShadow = firm; if (!firm) o.renderOrder = 4; g.add(o); } return g; }
  if (b.$ === 'map') return new Map(b.list.map(([k, q]) => [k, unpack(q)])); return Object.fromEntries(Object.entries(b.v).map(([k, q]) => [k, unpack(q)]));
}
