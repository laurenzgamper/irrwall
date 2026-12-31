// Gegner und Landschaft aus einfachen Körpern, mit gemalten Texturen und eingebackenem Licht.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as P from './paint.ts';
import type { FolkKind, CreepKind } from '../../shared/config.ts';

export const TEAM = [0xe23b2e, 0x2f7fe6, 0xf2b01e, 0x9a4fe0, 0x1fc4c0, 0xff7ac0, 0xf4f1ea, 0x8a5a2c];
export type Mat = 'wood' | 'stone' | 'dark' | 'roof' | 'metal' | 'hide' | 'crystal' | 'glow' | 'cloth' | 'rock' | 'skin' | 'skin0' | 'skin1' | 'skin2' | 'skin3' | 'ice' | 'glaze' | 'aura' | 'spirit' | 'eye';
const maps = { wood: P.wood(), stone: P.stone(), dark: P.stone(256, 20), roof: P.shingle(), metal: P.metal(), hide: P.hide(), crystal: P.crystal(), rock: P.rock() };
/** Standardmaterial mit hellem Rand, damit sich Figuren vom Boden abheben. */
const std = (o: THREE.MeshStandardMaterialParameters, rim = 0.5) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, ...o });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimK = pow(clamp(1. - dot(normal, normalize(vViewPosition)), 0., 1.), 3.); outgoingLight += rimK * ${rim.toFixed(2)} * (diffuseColor.rgb * 1.6 + vec3(.10, .09, .13));\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'rim' + rim; return m;
};
export const mats: Record<Mat, THREE.Material> = {
  wood: std({ map: maps.wood }), stone: std({ map: maps.stone }), dark: std({ map: maps.dark, color: 0xe6dcff }), roof: std({ map: maps.roof }), rock: std({ map: maps.rock }),
  metal: std({ map: maps.metal, metalness: 0.45, roughness: 0.38 }), hide: std({ map: maps.hide, roughness: 0.78 }), cloth: std({ side: THREE.DoubleSide, roughness: 0.9 }),
  crystal: std({ map: maps.crystal, roughness: 0.16, metalness: 0.1, emissive: 0x2a9fe0, emissiveIntensity: 0.55, emissiveMap: maps.crystal }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  skin: std({ roughness: 0.74 }, 0.7),
  // Haut und Stoff je Volk: verrusst, weich, geschliffen, stumpf
  skin0: std({ roughness: 0.95 }, 0.35), skin1: std({ roughness: 0.82 }, 0.45), skin2: std({ roughness: 0.42, metalness: 0.05 }, 0.6), skin3: std({ roughness: 1 }, 0.55),
  ice: std({ map: maps.crystal, roughness: 0.12, metalness: 0.1, emissive: 0x3a8fc8, emissiveIntensity: 0.35, emissiveMap: maps.crystal }, 1.1),
  glaze: std({ roughness: 0.2 }, 0.9),     // klares, glattes Eis ohne Muster
  eye: std({ roughness: 0.12 }, 0),        // nur in Figuren: dort malt `uber` Iris und Pupille
  spirit: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),     // leuchtet, aber mit eingebackenem Schatten
  aura: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
};
// ---------- Ein Material für alle Figuren ----------
// Statt acht Materialien gibt es eines. Jeder Eckpunkt weiss, welches Muster, welche Rauheit,
// wie viel Metall und wie viel Randlicht er hat. So passen ganze Figuren in ein Netz.
const LAYERS = ['wood', 'stone', 'dark', 'roof', 'metal', 'hide', 'crystal', 'rock'] as const;
function layers() {
  const n = 256, data = new Uint8Array(n * n * 4 * LAYERS.length), cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d', { willReadFrequently: true })!;
  // Bilder von oben nach unten, Texturen von unten nach oben: deshalb spiegeln
  LAYERS.forEach((k, i) => { c.setTransform(1, 0, 0, -1, 0, n); c.drawImage(maps[k].image as HTMLCanvasElement, 0, 0, n, n); data.set(c.getImageData(0, 0, n, n).data, i * n * n * 4); });
  const t = new THREE.DataArrayTexture(data, n, n, LAYERS.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const UNLIT = 9, EYE = 10;
/** Muster (0 = keins, 9 = leuchtet selbst, 10 = Auge), Rauheit, Metall, Randlicht. Beim Auge stehen dort Art, Pupille und Schatten des Lids, siehe `globe` in `eyes.ts`. */
const LOOK: Partial<Record<Mat, [number, number, number, number]>> = {
  wood: [1, 0.86, 0, 0.5], stone: [2, 0.86, 0, 0.5], dark: [3, 0.86, 0, 0.5], roof: [4, 0.86, 0, 0.5], metal: [5, 0.38, 0.45, 0.5], hide: [6, 0.78, 0, 0.5], crystal: [7, 0.16, 0.1, 0.5], ice: [7, 0.14, 0.1, 0.8], glaze: [0, 0.2, 0, 0.9], rock: [8, 0.86, 0, 0.5], cloth: [0, 0.9, 0, 0.5],
  skin: [0, 0.74, 0, 0.7], skin0: [0, 0.95, 0, 0.35], skin1: [0, 0.82, 0, 0.45], skin2: [0, 0.42, 0.05, 0.6], skin3: [0, 1, 0, 0.55], glow: [UNLIT, 1, 0, 0], spirit: [UNLIT, 1, 0, 0], eye: [EYE, 0, 0.36, 1],
};
/**
 * Malt ein Auge. `q` ist der Ort auf dem Auge, der Rand der Iris liegt bei 1. `k`: Art der Pupille und Glut, Grösse der Pupille, Schatten des Lids.
 * Fasern und Rand verschwinden, sobald das Auge klein wird, sonst flimmern sie. `hot` leuchtet selbst, `wet` ist der feuchte Glanz.
 */
const EYEBALL = `
vec3 eyeball(vec3 c, vec2 q, vec3 k, out float own, out float wet) {
  float code = floor(k.x * 15. + .5), shape = mod(code, 4.), glow = floor(code / 4. + .01), r = length(q), th = atan(q.y, q.x), px = max(fwidth(q.x), fwidth(q.y)), aa = px * .9 + .02, near = 1. - smoothstep(.05, .2, px);
  float inside = 1. - smoothstep(1. - aa, 1. + aa * .4, r), d = shape < .5 ? r : shape < 1.5 ? length(vec2(q.x * (2.5 + 1.6 * q.y * q.y), q.y * .52)) : length(vec2(q.x * .62, q.y * 1.75)), hole = 1. - smoothstep(k.y - aa, k.y + aa, d);
  float fib = sin(th * 19. + sin(th * 5.) * 2.) * .5 + sin(th * 34. + r * 5. + sin(th * 9.) * 1.5) * .35 + sin(th * 57. - r * 8.) * .22, ring = 1. - smoothstep(k.y + .06, k.y + .34, d);
  vec3 iris = c * (.62 + .75 * (1. - smoothstep(-.85, .75, q.y))) * (1. + .42 * fib * near * smoothstep(.12, .5, r)) * (1. + .75 * ring); if (glow > .5) { float in1 = 1. - smoothstep(k.y * .8, .95, d + .16 * fib * near); iris = c * mix(vec3(.34, .2, .2), vec3(.8, .95, .95), in1) * (.8 + .3 * (1. - smoothstep(-.8, .6, q.y))); } iris = mix(iris, iris * vec3(.16, .15, .17), smoothstep(.7, 1.02, r));
  float vein = pow(1. - abs(sin(th * 7. + sin(r * 6. + th * 3.) * .9)), 9.) * smoothstep(1.15, 1.9, r) * near;
  vec3 ball = c * mix(1., .5, smoothstep(1.25, 2.4, r)) * mix(vec3(.45), vec3(1.), smoothstep(.98, 1.16, r)) * mix(vec3(1.), vec3(.95, .42, .36), vein * .6);
  vec3 col = mix(ball, mix(iris, vec3(.004, .003, .005), hole), inside) * k.z; own = glow;
  vec2 g = q - vec2(-.34, .36); wet = (1. - smoothstep(.13 - aa, .13 + aa, length(g * vec2(1., .82)))) * (glow > .5 ? .7 : 1.1) + (1. - smoothstep(.02, .2 + aa, length(q - vec2(.36, -.44)))) * .28;
  return col;
}
`;
export const uber = new THREE.MeshStandardMaterial({ vertexColors: true });
const uMaps = { value: null as THREE.DataArrayTexture | null };
uber.onBeforeCompile = s => {
  uMaps.value ??= layers(); s.uniforms.uMaps = uMaps;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; varying vec4 vM; varying vec2 vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = vec4(aM.x * 10.2, aM.yzw); vT = uv; vColor.rgb *= 4.;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uMaps; varying vec4 vM; varying vec2 vT;' + EYEBALL)
    .replace('#include <map_fragment>', 'float layer = floor(vM.x + .5); vec3 pat = texture(uMaps, vec3(vT, clamp(layer - 1., 0., 7.))).rgb; if (layer < .5 || layer > 8.5) pat = vec3(1.); diffuseColor.rgb *= pat; float eyeE = 0., eyeG = 0.; if (layer > 9.5) diffuseColor.rgb = eyeball(diffuseColor.rgb, vT, vM.yzw, eyeE, eyeG);')
    .replace('#include <normal_fragment_maps>', `
      // Oberfläche: Holz, Stein, Leder und Fels bekommen Tiefe aus ihrem Muster, Stoff und Haut aus feinem Gewebe
      { float hgt = layer < .5 ? sin(vT.x * 19. + sin(vT.y * 13.) * 2.2) * sin(vT.y * 17. + sin(vT.x * 11.) * 1.7) * .1 : layer < 8.5 && layer != 7. ? dot(pat, vec3(.33)) : 0.;
        vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1); vec3 gr = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2); float near = smoothstep(46., 14., length(vViewPosition)); normal = normalize(abs(det) * normal - (layer > 4.5 && layer < 5.5 ? .003 : .02) * clamp(2.2 * length(dpx) / max(length(dFdx(vT)), 1e-6), 0., 1.) * near * gr); }      // auf kleinen Teilen liegt das Muster dicht, dort flacher
      `)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vM.y + (layer > .5 && layer < 8.5 ? (.5 - dot(pat, vec3(.33))) * .3 : 0.), .06, 1.); if (layer > 9.5) roughnessFactor = .16;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = layer > 9.5 ? 0. : vM.z;')
    .replace('#include <emissivemap_fragment>', 'if (layer > 6.5 && layer < 7.5) totalEmissiveRadiance += pat * vec3(.02, .15, .30);')
    .replace('#include <opaque_fragment>', 'float rimK = pow(clamp(1. - dot(normal, normalize(vViewPosition)), 0., 1.), 3.); outgoingLight += rimK * vM.w * (diffuseColor.rgb * 1.6 + vec3(.10, .09, .13)); if (layer > 9.5) outgoingLight = (outgoingLight - rimK * vM.w * (diffuseColor.rgb * 1.6 + vec3(.10, .09, .13))) * (eyeE > .5 ? .2 : .7) + diffuseColor.rgb * (eyeE > .5 ? .7 + .12 * eyeE : .45) + vec3(1., .99, .96) * eyeG; else if (layer > 8.5) outgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>');
};
const col = new THREE.Color();
/** Wie fein neue Modelle gebaut werden: 0 grob, 1 fein, 2 sehr fein, 3 extrem (nur für den Test). */
export const fine = { q: 0 };
/** Die Netze eines Modells in einer Feinheit, nach Gelenk benannt. */
export type Shape = Map<string, THREE.BufferGeometry>;
export interface Id { kind: FolkKind | CreepKind; level: number; owner: number }
/** Hängt an jedem Modell (`userData.fine`): liefert dieselbe Figur feiner, sobald jemand sie gebaut hat. */
export class Fine {
  /** Lässt eine Feinheit im Hintergrund bauen, gesetzt von `workshop.ts`. */
  static order: ((id: Id, q: number) => Promise<void>) | null = null;
  /** Die einfachste Form, für Schatten und schwache Geräte. Nur Gegner haben eine. */ low?: Shape;
  private sets: (Shape | undefined)[] = []; private build: () => Shape; private id?: Id; private asked = new Set<number>();
  constructor(build: () => Shape, id?: Id) { this.build = build; this.id = id; }
  get(q: number) { return this.sets[q]; }
  set(q: number, s: Shape) { this.sets[q] ??= s; }
  /** Bestellt eine Feinheit, ohne darauf zu warten. */
  fetch(q: number) { if (this.sets[q] || this.asked.has(q)) return; if (!Fine.order || !this.id) { this.make(q); return; } this.asked.add(q); void Fine.order(this.id, q); }
  make(q: number): Shape { let s = this.sets[q]; if (!s) { const keep = fine.q; fine.q = q; try { s = this.sets[q] = this.build(); } finally { fine.q = keep; } } return s; }
}
export const shapeOf = (l: THREE.Object3D[]): Shape => { const m: Shape = new Map(); for (const r of l) r.traverse(o => { if (o instanceof THREE.Mesh) m.set(o.name, o.geometry); }); return m; };
/** Teile je Kante und Rundungen für die eingestellte Feinheit. */
export const cuts = () => [1, 2, 3, 5][fine.q], more = (n: number, by = 1) => Math.round(n * (1 + [0, 0.45, 0.9, 2][fine.q] * by));
/** Rundet harte Kanten ab. Jedes Dreieck wird unterteilt, nahe an echten Kanten kippt die Fläche zur Nachbarin hin und sinkt etwas ein. Kanten zwischen Dreiecken in einer Ebene bleiben unsichtbar. */
export function chamfer(g0: THREE.BufferGeometry, wide = 0.3): THREE.BufferGeometry {
  const n = cuts(); if (n < 2) return g0; const g = g0.index ? g0.toNonIndexed() : g0, P0 = g.attributes.position.array, U0 = g.attributes.uv?.array, tris = P0.length / 9, key = (i: number) => `${Math.round(P0[i] * 2e4)},${Math.round(P0[i + 1] * 2e4)},${Math.round(P0[i + 2] * 2e4)}`;
  const N = new Float32Array(tris * 3), edge = new Map<string, number[]>(), corner = new Map<string, [number, number, number]>(), ids: string[] = new Array(tris * 3);
  for (let t = 0; t < tris; t++) {
    const o = t * 9, ax = P0[o + 3] - P0[o], ay = P0[o + 4] - P0[o + 1], az = P0[o + 5] - P0[o + 2], bx = P0[o + 6] - P0[o], by = P0[o + 7] - P0[o + 1], bz = P0[o + 8] - P0[o + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; N.set([nx, ny, nz], t * 3);
    for (let c = 0; c < 3; c++) ids[t * 3 + c] = key(o + c * 3); for (let c = 0; c < 3; c++) { const a = ids[t * 3 + c], b = ids[t * 3 + ((c + 1) % 3)], e = a < b ? a + '|' + b : b + '|' + a; (edge.get(e) ?? (edge.set(e, []), edge.get(e)!)).push(t); }
  }
  // Mittlere Richtung je Ecke, jede Ebene zählt nur einmal
  const seen = new Map<string, number[][]>(); for (let t = 0; t < tris; t++) for (let c = 0; c < 3; c++) { const id = ids[t * 3 + c], l = seen.get(id) ?? (seen.set(id, []), seen.get(id)!), m = [N[t * 3], N[t * 3 + 1], N[t * 3 + 2]]; if (!l.some(q => q[0] * m[0] + q[1] * m[1] + q[2] * m[2] > 0.995)) l.push(m); }
  for (const [id, l] of seen) { const v = [0, 0, 0]; for (const q of l) { v[0] += q[0]; v[1] += q[1]; v[2] += q[2]; } const k = Math.hypot(v[0], v[1], v[2]) || 1; corner.set(id, [v[0] / k, v[1] / k, v[2] / k]); }
  g.computeBoundingSphere(); const count = tris * n * n * 3, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2); let w = 0; g.computeBoundingBox(); const bb = g.boundingBox!, sink = Math.min(g.boundingSphere!.radius * 0.055, Math.min(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) * 0.07);      // dünne Teile sinken weniger ein
  for (let t = 0; t < tris; t++) {
    const o = t * 9, f = [N[t * 3], N[t * 3 + 1], N[t * 3 + 2]], hard = [0, 1, 2].map(c => { const a = ids[t * 3 + ((c + 1) % 3)], b = ids[t * 3 + ((c + 2) % 3)], l = edge.get(a < b ? a + '|' + b : b + '|' + a)!; return l.length < 2 || l.some(q => q !== t && N[q * 3] * f[0] + N[q * 3 + 1] * f[1] + N[q * 3 + 2] * f[2] < 0.985); }), C = [0, 1, 2].map(c => corner.get(ids[t * 3 + c])!);
    const put = (i: number, j: number) => {
      const b = [1 - (i + j) / n, i / n, j / n]; let e = 1; for (let c = 0; c < 3; c++) if (hard[c]) e = Math.min(e, b[c]); let k = Math.min(1, e / wide); k = k * k * (3 - 2 * k); const p = w * 3; let mx = 0, my = 0, mz = 0; for (let c = 0; c < 3; c++) { pos[p] += P0[o + c * 3] * b[c]; pos[p + 1] += P0[o + c * 3 + 1] * b[c]; pos[p + 2] += P0[o + c * 3 + 2] * b[c]; mx += C[c][0] * b[c]; my += C[c][1] * b[c]; mz += C[c][2] * b[c]; if (U0) { uv[w * 2] += U0[t * 6 + c * 2] * b[c]; uv[w * 2 + 1] += U0[t * 6 + c * 2 + 1] * b[c]; } }
      const l = Math.hypot(mx, my, mz) || 1; mx = (mx / l) * (1 - k) + f[0] * k; my = (my / l) * (1 - k) + f[1] * k; mz = (mz / l) * (1 - k) + f[2] * k; const q = Math.hypot(mx, my, mz) || 1; nor[p] = mx / q; nor[p + 1] = my / q; nor[p + 2] = mz / q; const s = sink * (1 - k); pos[p] -= nor[p] * s; pos[p + 1] -= nor[p + 1] * s; pos[p + 2] -= nor[p + 2] * s; w++;
    };
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { put(i, j); put(i + 1, j); put(i, j + 1); if (j < n - i - 1) { put(i + 1, j); put(i + 1, j + 1); put(i, j + 1); } }
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.userData.part = n * n; return out;
}
/** Wie stark die Formen eines Volks aus dem Lot geraten: Glutklan, Dornhain, Firnvolk, Schattenhof. Ohne Volk 1. */
const CROOKED = [1, 1.25, 0.6, 1.15];
/**
 * Verbiegt ein Netz mit weichen Wellen in drei Grössen, damit nichts wie gedrechselt aussieht. Die Verschiebung hängt nur vom Ort ab:
 * Teile, die sich berühren, bleiben verbunden, und alle Feinheiten einer Figur verbiegen sich gleich. `size` ist die Grösse des Dings in Feldern.
 * `even` spiegelt die Wellen: bei 1 verbiegen sich links und rechts genau gleich. Köpfe brauchen das, sonst sitzt das Gesicht schief.
 */
function grow(g: THREE.BufferGeometry, k: number, size = 1, even = 0) {
  const P0 = g.attributes.position.array as Float32Array, N = g.attributes.normal.array as Float32Array, W: [number, number, number][] = [[0.021, 7, 1.3], [0.011, 17, 4.1], [0.0035, 41, 2.2]], q = [0, 0, 0, 0, 0, 0];
  /** Zählt Verschiebung und Drehung an einem Ort dazu, `h` ist der Anteil, `s` die Seite. */
  const bend = (x: number, y: number, z: number, a: number, b: number, c: number, h: number, s: number) => { for (const [amp, freq, ph] of W) {
    const f = freq / size, A = amp * k * size * h, J = amp * k * freq * h, u = f * (y + 0.6 * z) + ph, v = f * (z + 0.5 * x) + ph * 1.7, w = f * (x + 0.7 * y) + ph * 2.3, cu = Math.cos(u) * J, cv = Math.cos(v) * J * 0.7, cw = Math.cos(w) * J;
    q[0] += Math.sin(u) * A; q[1] += Math.sin(v) * A * 0.7; q[2] += Math.sin(w) * A * s; q[3] -= cv * 0.5 * b + cw * c; q[4] -= cu * a + cw * 0.7 * c; q[5] -= (cu * 0.6 * a + cv * b) * s;
  } };
  for (let i = 0; i < P0.length; i += 3) {
    const x = P0[i], y = P0[i + 1], z = P0[i + 2], a = N[i], b = N[i + 1], c = N[i + 2]; q.fill(0); bend(x, y, z, a, b, c, 1 - even / 2, 1); if (even) bend(x, y, -z, a, b, -c, even / 2, -1);
    const nx = a + q[3], ny = b + q[4], nz = c + q[5], l = Math.hypot(nx, ny, nz) || 1; P0[i] = x + q[0]; P0[i + 1] = y + q[1]; P0[i + 2] = z + q[2]; N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
  }
  return g;
}
/** Dieselbe Fläche von hinten. */
function flipped(g: THREE.BufferGeometry) { const q = g.clone(); for (const k of Object.keys(q.attributes)) { const a = q.attributes[k], n = a.itemSize, d = a.array as Float32Array; for (let i = 0; i < a.count; i += 3) for (let c = 0; c < n; c++) { const x = i * n + n + c, y = i * n + 2 * n + c, t = d[x]; d[x] = d[y]; d[y] = t; } if (k === 'normal') for (let i = 0; i < d.length; i++) d[i] = -d[i]; } return q; }
/** Verschweisst gleiche Ecken und speichert Richtung, Farbe und Material in kleineren Zahlen: 44 statt 64 Byte je Ecke. */
function weld(g: THREE.BufferGeometry, solid: boolean) {
  const n = g.attributes.position.count, P0 = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, C = g.attributes.color.array, M = g.attributes.aM?.array, K = 11, key = new Int32Array(n * K);
  for (let i = 0; i < n; i++) { const k = i * K, a = i * 3; key[k] = Math.round(P0[a] * 1e4); key[k + 1] = Math.round(P0[a + 1] * 1e4); key[k + 2] = Math.round(P0[a + 2] * 1e4); for (let c = 0; c < 3; c++) { key[k + 3 + c] = Math.round(N[a + c] * 500); key[k + 8 + c] = Math.round(C[a + c] * 400) + (M && c ? Math.round(M[i * 4 + c - 1] * 100) * 65536 : 0); } key[k + 6] = Math.round(U[i * 2] * 2000); key[k + 7] = Math.round(U[i * 2 + 1] * 2000); }
  let size = 1024; while (size < n * 2) size *= 2; const slot = new Int32Array(size).fill(-1), index = new Uint32Array(n), first = new Int32Array(n); let m = 0;
  for (let i = 0; i < n; i++) { let h = 17; for (let c = 0; c < K; c++) h = Math.imul(h ^ key[i * K + c], 0x5bd1e995) ^ (h >>> 13); h = (h ^ (h >>> 15)) & (size - 1); for (;;) { const j = slot[h]; if (j < 0) { slot[h] = m; first[m] = i; index[i] = m++; break; } let same = true; const f = first[j]; for (let c = 0; c < K; c++) if (key[i * K + c] !== key[f * K + c]) { same = false; break; } if (same) { index[i] = j; break; } h = (h + 1) & (size - 1); } }
  const out = new THREE.BufferGeometry(), pos = new Float32Array(m * 3), uv = new Float32Array(m * 2), nor = new Int16Array(m * 4), top = solid ? 4 : 1, rgb = solid ? new Uint16Array(m * 4) : new Float32Array(m * 3), mat = new Uint8Array(solid ? m * 4 : 0);
  for (let j = 0; j < m; j++) { const i = first[j], a = i * 3; for (let c = 0; c < 3; c++) { pos[j * 3 + c] = P0[a + c]; nor[j * 4 + c] = N[a + c] * 32767; if (solid) rgb[j * 4 + c] = Math.min(1, C[a + c] / top) * 65535; else rgb[j * 3 + c] = C[a + c]; } uv[j * 2] = U[i * 2]; uv[j * 2 + 1] = U[i * 2 + 1]; if (solid) { rgb[j * 4 + 3] = 65535; mat[j * 4] = M[i * 4] * 25; for (let c = 1; c < 4; c++) mat[j * 4 + c] = Math.min(1, M[i * 4 + c]) * 255; } }
  out.setIndex(new THREE.BufferAttribute(index, 1)); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.setAttribute('color', solid ? new THREE.BufferAttribute(rgb, 4, true) : new THREE.BufferAttribute(rgb, 3)); if (solid) out.setAttribute('aM', new THREE.BufferAttribute(mat, 4, true)); return out;
}
const pos0 = (g: THREE.BufferGeometry) => g.index?.count ?? g.attributes.position.count;
/** Sammelt Teile und verschmilzt sie je Material zu einem Netz. */
class Kit {
  parts = new Map<Mat, THREE.BufferGeometry[]>(); form = -1;
  add(m: Mat, g: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: [number, number, number] | number = 1, uv = 1, lit = 1) {
    if (m === 'skin' && this.form >= 0) m = ('skin' + this.form) as Mat;
    const whole = 3 * ((g.userData.part as number) ?? 1), clay = !!g.userData.clay, flame = !!g.userData.flame && m === 'glow'; let q = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); const look = g.attributes.eye; if (look) q.userData = { look: Float32Array.from({ length: pos0(g) * 3 }, (_, i) => look.array[(g.index ? g.index.getX((i / 3) | 0) : (i / 3) | 0) * 3 + (i % 3)]) }; const src = g.attributes.tint, own = src && Float32Array.from({ length: pos0(g) * 3 }, (_, i) => src.array[(g.index ? g.index.getX((i / 3) | 0) : (i / 3) | 0) * 3 + (i % 3)]);      // eigene Farbe je Ecke
    const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    q.computeBoundingBox(); const lo = q.boundingBox!.min.y, hi = q.boundingBox!.max.y, pos = q.attributes.position, c = new Float32Array(pos.count * 3); col.set(color); let face = 1; const grain = P.rnd(Math.round(Math.abs(p[0] * 7919 + p[1] * 104729 + p[2] * 1299709) + col.r * 991 + col.g * 577 + col.b * 311) % 100_003);      // hängt am Teil selbst, damit alle Feinheiten gleich gefärbt sind
    for (let i = 0; i < pos.count; i++) { const t = hi > lo ? (pos.getY(i) - lo) / (hi - lo) : 1; let k = m === 'glow' || m === 'aura' || m === 'spirit' ? lit : (0.62 + 0.5 * t) * lit;
      // Glutklan: Russ in weichen Flecken, in der groben Form je Fläche. Flammen sind unten hell und oben rot. Firnvolk: Schliff je Fläche. Schattenhof: Dreck je Ecke.
      if (m !== 'glow' && m !== 'aura' && m !== 'spirit') { if (clay) { const X = p[0] + pos.getX(i), Y = p[1] + pos.getY(i), Z = p[2] + pos.getZ(i), v = Math.sin(X * 23 + Math.sin(Y * 17) * 2.1) * Math.sin(Z * 21 + Math.sin(X * 15) * 1.7) * Math.sin(Y * 19 + 1); k *= (1.02 - 0.2 * Math.max(0, v)) * (0.9 + 0.22 * t); } else if (this.form === 0) { if (i % whole === 0) face = grain() < 0.2 ? 0.74 : 0.96 + grain() * 0.24; k *= face * (0.88 + 0.24 * t); } else if (this.form === 1) k *= 1.06; else if (this.form === 2) { if (i % whole === 0) face = 0.72 + grain() * 0.34; k *= face; } else if (this.form === 3) { const v = Math.sin(Math.round(pos.getX(i) * 900) * 12.9898 + Math.round(pos.getY(i) * 900) * 78.233 + Math.round(pos.getZ(i) * 900) * 37.719) * 43758.5453; k *= 0.58 + (v - Math.floor(v)) * 0.5; } } if (lit === 1 || m !== 'glow') { const w = Math.sin((p[0] + pos.getX(i)) * 13 + Math.sin((p[2] + pos.getZ(i)) * 9) * 2) * Math.sin((p[1] + pos.getY(i)) * 11 + (p[2] + pos.getZ(i)) * 7); k *= 1 + w * 0.09; } c[i * 3] = col.r * k * (0.97 + 0.06 * t); c[i * 3 + 1] = col.g * k * (flame ? 1.28 - 0.62 * t : 1); c[i * 3 + 2] = col.b * k * (1.1 - 0.12 * t); }
    if (own) for (let i = 0; i < pos.count; i++) { const y = (pos.getY(i) - lo) / (hi - lo || 1), k = lit * (m === 'glow' || m === 'spirit' || m === 'aura' || m === 'eye' ? 1 : 1 + 0.2 * y); c[i * 3] = own[i * 3] * k * col.r; c[i * 3 + 1] = own[i * 3 + 1] * k * col.g; c[i * 3 + 2] = own[i * 3 + 2] * k * col.b; }
    q.setAttribute('color', new THREE.BufferAttribute(c, 3));
    if (uv !== 1) { const u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * uv, u.getY(i) * uv); }
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sc));
    if (m === 'spirit') { const n = q.attributes.normal; for (let i = 0; i < pos.count; i++) { const f = 0.34 + 0.95 * Math.max(0, n.getX(i) * 0.25 + n.getY(i) * 0.82 + n.getZ(i) * 0.5) ** 1.4; c[i * 3] *= f; c[i * 3 + 1] *= f; c[i * 3 + 2] *= f; } }
    if (!this.parts.has(m)) this.parts.set(m, []); this.parts.get(m)!.push(q); return this;
  }
  /** Eine Figur: alles Feste in einem Netz, alles Durchscheinende in einem zweiten. */
  figure(name = '') {
    const g = new THREE.Group(), solid: THREE.BufferGeometry[] = [], light: THREE.BufferGeometry[] = [];
    for (const [m, l] of this.parts) for (const q of l) {
      if (m === 'aura') { light.push(q); continue; } const n = q.attributes.position.count, a = new Float32Array(n * 4), k = LOOK[m]!; for (let i = 0; i < n; i++) a.set(k, i * 4); const look = q.userData.look as Float32Array | undefined; if (look) for (let i = 0; i < n; i++) a.set(look.subarray(i * 3, i * 3 + 3), i * 4 + 1); q.setAttribute('aM', new THREE.BufferAttribute(a, 4));
      if (m === 'dark') { const c = q.attributes.color; for (let i = 0; i < n; i++) c.setXYZ(i, c.getX(i) * 0.79, c.getY(i) * 0.72, c.getZ(i)); } solid.push(q);
      if (m === 'cloth') solid.push(flipped(q));                                                        // Stoff ist von beiden Seiten zu sehen
    }
    const add = (l: THREE.BufferGeometry[], m: THREE.Material) => { if (!l.length) return; const me = new THREE.Mesh(weld(grow(mergeGeometries(l), CROOKED[this.form] ?? 1, 1, this.form >= 0 && (name === 'head' || name === 'mate') ? 0.88 : 0), m === uber), m); me.name = name + (m === uber ? '/s' : '/l'); me.castShadow = me.receiveShadow = m === uber; if (m !== uber) me.renderOrder = 4; g.add(me); }; add(solid, uber); add(light, mats.aura); return g;
  }
  build(k = 1) { const g = new THREE.Group(); let size = 0.6; for (const l of this.parts.values()) for (const q of l) { q.computeBoundingBox(); size = Math.max(size, q.boundingBox!.max.y); } size = Math.min(size, 3); for (const [m, l] of this.parts) { const me = new THREE.Mesh(weld(grow(mergeGeometries(l), k, size), false), mats[m]); me.castShadow = me.receiveShadow = m !== 'glow' && m !== 'aura' && m !== 'spirit'; if (m === 'aura') me.renderOrder = 4; g.add(me); } return g; }
}
export const box = (w: number, h: number, d: number) => chamfer(new THREE.BoxGeometry(w, h, d));
export const cyl = (a: number, b: number, h: number, n = 10): THREE.BufferGeometry => new THREE.CylinderGeometry(a, b, h, more(n, 0.8));
export const cone = (r: number, h: number, n = 8): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, n < 6 ? n : more(n, 0.8));
export const ball = (r: number, a = 14, b = 10): THREE.BufferGeometry => new THREE.SphereGeometry(r, more(a), more(b));
/** Unregelmässiger Brocken. */
export function boulder(r: number, seed: number, d = 1) { const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position, map = new Map<string, number>(), rr = P.rnd(seed); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(); if (!map.has(k)) map.set(k, 0.74 + rr() * 0.42); const f = map.get(k)!; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.86, p.getZ(i) * f); } g.computeVertexNormals(); return chamfer(g, 0.5); }
/** Wehendes Banner, am Mast befestigt. */
export function banner(k: Kit, x: number, y: number, z: number, team: number, s = 1) {
  k.add('wood', cyl(0.018, 0.024, 0.62 * s, 6), 0xffe0b0, [x, y + 0.31 * s, z]); k.add('metal', cone(0.035, 0.09, 6), 0xffcf5a, [x, y + 0.66 * s, z]);
  const g = new THREE.PlaneGeometry(0.34 * s, 0.26 * s, 6, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getX(i) + 0.17 * s) / (0.34 * s); p.setZ(i, Math.sin(t * 5) * 0.05 * s * t); if (t > 0.98) p.setY(i, p.getY(i) * 0.35); } g.computeVertexNormals();
  k.add('cloth', g, team, [x + 0.18 * s, y + 0.47 * s, z], [0, 0, 0], 1, 1, 1.15);
}
export const ringOf = (n: number, f: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) f((i / n) * Math.PI * 2, i); };

/** Ein Pfahl der Palisade. */
export function log() { const k = new Kit(); k.add('wood', cyl(0.105, 0.12, 0.78, 8), 0xffffff, [0, 0.36, 0], [0, 0, 0], 1, 0.6); k.add('wood', cone(0.108, 0.22, 8), 0xffe2b4, [0, 0.86, 0], [0, 0, 0], 1, 0.4, 1.25); k.add('metal', cyl(0.127, 0.127, 0.06, 8), 0x8d95aa, [0, 0.56, 0]); return k.build().children as THREE.Mesh[]; }


// ---------- Landschaft ----------
export function conifer(seed: number, tint: number) {
  const k = new Kit(), r = P.rnd(seed); k.add('wood', cyl(0.09, 0.15, 0.7, 7), 0xb87a50, [0, 0.35, 0], [0, 0, 0], 1, 0.4);
  for (let i = 0; i < 4; i++) { const g = new THREE.ConeGeometry(0.82 - i * 0.17, 0.86 - i * 0.07, 11, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) if (p.getY(j) < 0) { const a = Math.atan2(p.getZ(j), p.getX(j)), f = 1 + 0.17 * Math.cos(a * 5.5 + i * 2 + seed); p.setX(j, p.getX(j) * f); p.setZ(j, p.getZ(j) * f); p.setY(j, p.getY(j) - 0.13 * Math.cos(a * 5.5 + i * 2 + seed)); } g.computeVertexNormals(); k.add('roof', g, tint, [(r() - 0.5) * 0.06, 0.86 + i * 0.47, (r() - 0.5) * 0.06], [0, r() * 6, 0], 1, 3, 0.95 + i * 0.22); }
  return k;
}
export function broadleaf(seed: number, tint: number) {
  const k = new Kit(), r = P.rnd(seed); k.add('wood', cyl(0.1, 0.19, 1.1, 7), 0xb87a50, [0, 0.55, 0], [0, 0, 0.05], 1, 0.4);
  for (let i = 0; i < 6; i++) { const a = i * 1.26, q = i === 5 ? 0 : 0.46; k.add('roof', boulder(0.52 + r() * 0.12, seed * 7 + i, i > 3 ? 2 : 1), tint, [Math.cos(a) * q, 1.42 + (i === 5 ? 0.42 : r() * 0.2), Math.sin(a) * q], [0, a, 0], 1, 2, i === 5 ? 1.25 : 0.95); }
  return k;
}
export function portal() {
  const k = new Kit(), S = 0xcabbe8; for (const s of [-1, 1]) { k.add('dark', box(0.62, 0.3, 0.66), 0xffffff, [0, 0.15, s * 0.98], [0, 0, 0], 1, 0.8); k.add('dark', new THREE.CylinderGeometry(0.22, 0.33, 1.9, 6), S, [0, 1.2, s * 0.98], [s * 0.07, 0, 0], 1, 1.4); k.add('dark', cone(0.16, 0.9, 5), 0xffffff, [0.06, 2.4, s * 1.15], [s * 0.5, 0, -0.1], 1, 0.8); k.add('glow', new THREE.OctahedronGeometry(0.1), 0xff4ad0, [0.3, 1.5, s * 0.95], [0, 0, 0], [1, 1.8, 1], 1, 1.8); }
  for (let i = 0; i < 7; i++) { const a = Math.PI * (i + 0.5) / 7; k.add('dark', box(0.46, 0.42, 0.4), i % 2 ? 0xffffff : S, [0, 2.0 + Math.sin(a) * 0.62, Math.cos(a) * 0.9], [-a + 1.57, 0, 0], 1, 0.5); } k.add('hide', ball(0.24, 10, 8), 0xf4ead2, [0.26, 2.66, 0], [0, 0, 0], [0.9, 1, 1]); for (const s of [-1, 1]) { k.add('glow', ball(0.055, 8, 6), 0xff4ad0, [0.45, 2.7, s * 0.09], [0, 0, 0], 1, 1, 2); k.add('hide', cone(0.07, 0.5, 6), 0xf4ead2, [0.2, 2.88, s * 0.26], [s * 0.9, 0, 0]); }
  return k.build();
}
export function fountain() {
  const k = new Kit(); k.add('stone', cyl(1.0, 1.12, 0.2, 14), 0xffffff, [0, 0.1, 0], [0, 0, 0], 1, 3); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; k.add('stone', box(0.24, 0.32, 0.48), i % 3 ? 0xf2ecff : 0xd9d2ea, [Math.cos(a) * 0.86, 0.34, Math.sin(a) * 0.86], [0, -a, 0], 1, 0.5); }
  k.add('stone', cyl(0.13, 0.22, 0.8, 8), 0xffffff, [0, 0.55, 0], [0, 0, 0], 1, 0.8); k.add('stone', cyl(0.42, 0.16, 0.16, 12), 0xffffff, [0, 0.98, 0], [0, 0, 0], 1, 1.2); k.add('crystal', new THREE.OctahedronGeometry(0.2), 0xa8fff4, [0, 1.36, 0], [0, 0, 0], [1, 1.7, 1]); k.add('glow', new THREE.OctahedronGeometry(0.09), 0x9ffff0, [0, 1.36, 0], [0, 0, 0], [1, 2, 1], 1, 1.6);
  return k.build();
}
const flags: THREE.Group[] = [];
/** Fahne in der Farbe einer Person, markiert ihre Bahn. */
export function laneFlag(team: number) { return (flags[team] ??= (() => { const k = new Kit(), c = TEAM[team]; k.add('wood', cyl(0.03, 0.045, 1.7, 7), 0xb87a48, [0, 0.85, 0], [0, 0, 0], 1, 0.4); k.add('metal', cone(0.05, 0.16, 6), 0xffd24a, [0, 1.78, 0], [0, 0, 0], 1, 1, 1.2); k.add('wood', cyl(0.022, 0.022, 0.56, 6), 0xb87a48, [0.02, 1.56, 0.2], [1.57, 0, 0]); k.add('cloth', box(0.025, 0.62, 0.46), c, [0.04, 1.23, 0.22], [0, 0, 0], 1, 0.7); for (const z of [-1, 1]) k.add('cloth', box(0.025, 0.22, 0.17), c, [0.04, 0.84, 0.22 + z * 0.14], [0, 0, 0], 1, 0.8); k.add('metal', cyl(0.09, 0.09, 0.03, 12), 0xfff0c0, [0.065, 1.27, 0.22], [0, 0, 1.57]); return k.figure(); })()).clone(); }
export function torch() { const k = new Kit(); k.add('wood', cyl(0.05, 0.07, 1.0, 6), 0xd89a62, [0, 0.5, 0], [0, 0, 0], 1, 0.4); k.add('metal', cyl(0.13, 0.07, 0.17, 8), 0x8d95aa, [0, 1.05, 0]); k.add('glow', cone(0.09, 0.28, 7), 0xff8a1e, [0, 1.25, 0], [0, 0, 0], 1, 1, 2); return k.build(); }
/** Steinerner Wächter am Eingang der Schlucht, auf sein Schwert gestützt. Blickt entlang +Z. */
export function guardian(seed: number) {
  const k = new Kit(), st = 0xf4eeff, dk = 0xd8cce8, r = P.rnd(seed), S = (g: THREE.BufferGeometry, p: [number, number, number], q: [number, number, number] = [0, 0, 0], c = st, s: [number, number, number] | number = 1) => k.add('stone', g, c, p, q, s, 0.7);
  S(box(1.7, 0.4, 1.5), [0, 0.2, 0], [0, 0, 0], dk); S(box(1.4, 0.3, 1.2), [0, 0.52, 0]);
  for (const x of [-1, 1]) { S(cyl(0.24, 0.3, 1.0, 8), [x * 0.3, 1.1, 0]); S(box(0.42, 0.24, 0.6), [x * 0.3, 0.75, 0.08], [0, 0, 0], dk); S(ball(0.36, 10, 8), [x * 0.72, 2.74, 0], [0, 0, 0], dk, [1, 0.85, 1]); S(cyl(0.17, 0.2, 0.75, 8), [x * 0.72, 2.36, 0.12], [-0.35, 0, 0]); S(cyl(0.15, 0.17, 0.72, 8), [x * 0.42, 1.98, 0.42], [-1.25, 0, x * 0.85]); }
  S(cyl(0.62, 0.48, 1.1, 8), [0, 2.1, 0], [0, 0.4, 0]); S(cyl(0.5, 0.56, 0.5, 8), [0, 1.55, 0], [0, 0.4, 0], dk); S(ball(0.3, 10, 9), [0, 3.12, 0.02]); S(cone(0.4, 0.55, 8), [0, 3.42, -0.02], [-0.12, 0.3, 0], dk); S(box(0.09, 0.3, 0.12), [0, 3.1, 0.29]); for (const x of [-1, 1]) k.add('glow', ball(0.045, 6, 5), 0x7af4ff, [x * 0.11, 3.16, 0.27], [0, 0, 0], 1, 1, 1.8);
  S(box(0.2, 1.9, 0.07), [0, 1.25, 0.62]); S(box(0.8, 0.13, 0.15), [0, 2.05, 0.62], [0, 0, 0], dk); S(cyl(0.055, 0.055, 0.4, 7), [0, 2.3, 0.62], [0, 0, 0], dk); S(box(1.1, 1.5, 0.05), [0, 2.0, -0.45], [0.12, 0, 0], dk);
  for (let i = 0; i < 9; i++) k.add('skin', ball(0.16 + r() * 0.14, 7, 5), [0x5ab83a, 0x3f8a34, 0x8cdc3a][i % 3], [(r() - 0.5) * 1.5, [0.42, 0.68, 2.98, 1.7][i % 4] + r() * 0.08, (r() - 0.4) * 0.9], [0, 0, 0], [1, 0.35, 1]); return k.build();
}
/** Holzbrücke entlang X, Fahrbahn auf Höhe 0. */
export function bridge(len: number, wide: number) {
  const k = new Kit(), r = P.rnd(9), n = Math.round(len / 0.24); for (let i = 0; i < n; i++) k.add('wood', box(0.21, 0.1, wide * (0.97 + r() * 0.05)), [0xd89a62, 0xc08048, 0xe0a870][(r() * 3) | 0], [-len / 2 + (i + 0.5) * (len / n), -0.02 - r() * 0.012, (r() - 0.5) * 0.05], [0, (r() - 0.5) * 0.05, 0], 1, 0.6);
  for (const z of [-1, 1]) { k.add('wood', box(len + 0.2, 0.16, 0.16), 0x9a6238, [0, -0.14, z * wide * 0.4]); for (let i = 0; i < 4; i++) { const x = -len / 2 + (i / 3) * len; k.add('wood', cyl(0.065, 0.08, 1.0, 7), 0xa86c40, [x, 0.2, z * (wide / 2 + 0.03)]); k.add('metal', cyl(0.085, 0.085, 0.06, 7), 0xffd24a, [x, 0.62, z * (wide / 2 + 0.03)]); } k.add('wood', box(len, 0.07, 0.07), 0xc08048, [0, 0.52, z * (wide / 2 + 0.03)]); k.add('wood', box(len, 0.05, 0.05), 0xb87848, [0, 0.27, z * (wide / 2 + 0.03)]); } return k.build();
}
/** Leiter, die mit dem Fuss nach vorne an einer Felskante der Höhe `h` lehnt. */
export function ladder(h: number) { const k = new Kit(), l = h * 1.22, lean = -0.32; for (const x of [-0.17, 0.17]) k.add('wood', cyl(0.028, 0.034, l, 6), 0xd89a5a, [x, l * 0.47, -Math.sin(-lean) * l * 0.47 + 0.18], [lean, 0, x * 0.1], 1, 0.4); for (let i = 1; i < 6; i++) { const t = (i / 6) * l * 0.95; k.add('wood', cyl(0.022, 0.022, 0.4, 5), 0xf0bd7c, [0, t, 0.18 - Math.sin(-lean) * t], [0, (i % 2 - 0.5) * 0.1, Math.PI / 2 + (i % 3 - 1) * 0.06], 1, 0.4); } return k.build(); }
export function crystals(color: number, seed: number) { const k = new Kit(), r = P.rnd(seed); for (let i = 0; i < 7; i++) { const a = r() * 6.3, d = i ? 0.12 + r() * 0.3 : 0, h = (i ? 0.35 : 0.9) + r() * 0.5; k.add('ice', cyl(0.02, 0.09 + r() * 0.05, h, 6), color, [Math.cos(a) * d, h * 0.42, Math.sin(a) * d], [Math.sin(a) * d * 1.3, r() * 3, -Math.cos(a) * d * 1.3], 1, 1, 1.35); } k.add('rock', boulder(0.26, seed, 1), 0xe2d8f6, [0, 0.02, 0], [0, 0, 0], [1.4, 0.6, 1.3]); return k.build(); }
export function toadstool(seed: number, color: number) { const k = new Kit(), r = P.rnd(seed); for (let i = 0; i < 4; i++) { const s = i ? 0.35 + r() * 0.4 : 1, a = r() * 6.3, d = i ? 0.35 + r() * 0.35 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d; k.add('skin', cyl(0.07 * s, 0.12 * s, 0.75 * s, 9), 0xfff0d8, [x, 0.37 * s, z], [0, 0, (r() - 0.5) * 0.2]); k.add('skin', new THREE.SphereGeometry(0.42 * s, 16, 9, 0, 6.3, 0, 1.6), color, [x, 0.68 * s, z], [0, 0, 0], [1, 0.75, 1]); k.add('skin', cyl(0.4 * s, 0.3 * s, 0.05 * s, 16), 0xffe8c8, [x, 0.67 * s, z]); for (let q = 0; q < 6; q++) { const b = q * 1.05 + r(), e = 0.18 + (q % 2) * 0.12; k.add('skin', ball(0.05 * s, 7, 5), 0xfffaf0, [x + Math.cos(b) * e * s, (0.68 + 0.315 * Math.sqrt(Math.max(0, 1 - (e / 0.42) ** 2))) * s, z + Math.sin(b) * e * s], [0, 0, 0], [1, 0.4, 1]); } } return k.build(); }
/** Schilf und Rohrkolben. */
export function reeds(seed: number) { const k = new Kit(), r = P.rnd(Math.round(Math.abs(seed) * 97) + 3); for (let i = 0; i < 9; i++) { const a = r() * 6.3, d = r() * 0.22, h = 0.35 + r() * 0.45, x = Math.cos(a) * d, z = Math.sin(a) * d, tilt: [number, number, number] = [(r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5]; k.add('hide', cone(0.022, h, 4), i % 3 ? 0x7fa83a : 0xa8b84a, [x, h / 2, z], tilt); if (i % 4 === 0) k.add('hide', cyl(0.028, 0.028, 0.14, 6), 0x6a3a1c, [x + tilt[2] * -h * 0.8, h * 0.95, z + tilt[0] * h * 0.8], tilt); } return k.build(); }
export function stump() { const k = new Kit(); k.add('wood', cyl(0.27, 0.36, 0.44, 9), 0xc98a5a, [0, 0.22, 0], [0, 0, 0], 1, 0.8); k.add('wood', cyl(0.255, 0.255, 0.02, 9), 0xffe2b0, [0, 0.45, 0]); for (let i = 0; i < 4; i++) k.add('wood', cone(0.11, 0.42, 5), 0xa86c42, [Math.cos(i * 1.6) * 0.33, 0.08, Math.sin(i * 1.6) * 0.33], [Math.sin(i * 1.6) * 1.2, 0, -Math.cos(i * 1.6) * 1.2]); k.add('hide', ball(0.1, 8, 6), 0xff5a3a, [0.24, 0.5, 0.05], [0, 0, 0], [1.2, 0.7, 1.2]); k.add('hide', cyl(0.035, 0.045, 0.12, 6), 0xfff2e0, [0.24, 0.43, 0.05]); return k.build(); }
export function rocks(seed: number) { const k = new Kit(), r = P.rnd(seed); k.add('rock', boulder(0.4, seed, 1), 0xf4eeff, [0, 0.26, 0]); k.add('rock', boulder(0.24, seed + 1, 1), 0xe2d8f6, [0.27, 0.14, 0.2 - r() * 0.4]); k.add('rock', boulder(0.16, seed + 2, 1), 0xffffff, [-0.26, 0.1, 0.24]); k.add('hide', boulder(0.25, seed + 3, 2), 0x6cbc3c, [-0.05, 0.46, -0.04], [0, 0, 0], [1.1, 0.42, 1.1]); return k.build(); }
export function ruin(h: number, seed: number) { const k = new Kit(); k.add('stone', box(0.8, 0.2, 0.8), 0xffffff, [0, 0.1, 0], [0, 0, 0], 1, 0.8); k.add('stone', cyl(0.25, 0.3, h, 9), 0xfff6ff, [0, 0.2 + h / 2, 0], [0, seed, 0], 1, 1.4); k.add('stone', boulder(0.3, seed, 1), 0xf2ecff, [0, 0.24 + h, 0], [0, 0, 0], [1, 0.4, 1]); k.add('hide', boulder(0.22, seed + 5, 1), 0x6cbc3c, [0.1, 0.32 + h, 0.05], [0, 0, 0], [1.2, 0.4, 1.2]); return k.build(); }
export { Kit };
/** Die kleinste Figur, die es gibt: ein festes und ein leuchtendes Körnchen. `warm` in `scene.ts` übersetzt damit die Programme der Sammelnetze. */
export function mark() { const k = new Kit(); k.add('wood', new THREE.OctahedronGeometry(0.001), 0xffffff); k.add('aura', new THREE.OctahedronGeometry(0.001), 0xffffff); return k.figure(); }
