// Modelliert Köpfe, Körper und Hände aus einem Stück: Weiche Klumpen verschmelzen, Höhlen werden herausgedrückt,
// darüber spannt sich eine geschlossene Haut. So wachsen Nase, Wangen und Lider aus dem Gesicht, statt aufgeklebt zu wirken.
import * as THREE from 'three';

export type V3 = [number, number, number];
/** Ein Klumpen in Form eines Eis. `k`: wie weich er mit dem Bisherigen verschmilzt. `cut` drückt ihn als Höhle hinein. Ohne `one` gibt es ihn links und rechts. */
export interface Blob { at: V3; r: V3; k?: number; cut?: boolean; rx?: number; ry?: number; rz?: number; one?: boolean }
/** Ein Farbfleck mit weichem Rand. `lit` über 1 lässt ihn glühen. */
export interface Stain { at: V3; r: number; c: number; a: number; lit?: number; one?: boolean }
export interface Shape3 { blobs: Blob[]; skin: number; paint?: Stain[]; /** Ringe von vorn nach hinten und Teile je Ring. */ seg: [number, number]; from?: V3; /** Poren und Narben, bei Fels grob. */ rough?: number; rock?: boolean; /** Rinde: Furchen von oben nach unten. */ bark?: boolean; far?: number; /** Wie viel der Unebenheiten links und rechts verschieden ist: 0 ganz gespiegelt, 1 ganz frei. */ odd?: number }
export interface Flesh {
  geo: THREE.BufferGeometry;
  /** Punkt auf der Haut in Richtung von `toward`. */
  hit(toward: V3): { p: V3; n: V3 };
  /** Nächster Punkt auf der Haut mit ihrer Farbe dort. Damit gehen Lider ohne Naht ins Gesicht über. */
  near(at: V3): { p: V3; n: V3; c: V3 };
}

const lin = (c: number, k = 1): V3 => { const q = new THREE.Color(c); return [q.r * k, q.g * k, q.b * k]; };
/** Baut die Haut. Blick entlang +X, dort liegen die Punkte am dichtesten. */
export function flesh(o: Shape3): Flesh {
  const B: number[][] = [], M: number[][] = [], from = o.from ?? [0, 0, 0], far = o.far ?? 1.9;
  // Paare stehen zweimal da, je Seite in anderer Folge: So fliessen die Formen links und rechts genau gleich ineinander
  for (const b of o.blobs) { const both = (b.one || Math.abs(b.at[2]) < 1e-4 ? [1] : [1, -1]).map(s => {
    const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((b.rx ?? 0) * s, (b.ry ?? 0) * s, b.rz ?? 0)).transpose().elements;
    return [b.at[0], b.at[1], b.at[2] * s, 1 / b.r[0], 1 / b.r[1], 1 / b.r[2], b.k ?? 0.1, b.cut ? 1 : 0, Math.max(...b.r), Math.min(...b.r), e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]];
  }); B.push(...both); M.push(...both.reverse()); }
  const rough = o.rough ?? 0, odd = o.odd ?? (o.rock ? 1 : 0.12), grain = (x: number, y: number, z: number) => o.bark ? Math.abs(Math.sin(Math.atan2(z, x + 0.35) * 5 + Math.sin(y * 2.7 + x) * 0.9 + Math.sin(y * 6.3 + z * 2) * 0.35)) * 1.5 - 0.9 + 0.3 * Math.sin(y * 7 + Math.sin(z * 5) * 2) : o.rock ? (Math.abs(Math.sin(x * 4.3 + Math.sin(y * 3.1) * 1.4)) + Math.abs(Math.sin(y * 5.1 + Math.sin(z * 3.7) * 1.6)) + Math.abs(Math.sin(z * 4.7 + Math.sin(x * 2.9) * 1.5))) * 0.5 - 0.95 : Math.sin(x * 19 + Math.sin(y * 13) * 1.7) * Math.sin(y * 23 + Math.sin(z * 17) * 1.3) * Math.sin(z * 21 + x * 9);
  const noise = (x: number, y: number, z: number) => { const m = Math.sqrt(z * z + 0.0004); return odd >= 1 ? grain(x, y, z) : grain(x, y, m) * (1 - odd) + grain(x, y, z) * odd; };
  const dist = (x: number, y: number, z: number) => {
    let d = 9; for (const b of z < 0 ? M : B) {
      const X = x - b[0], Y = y - b[1], Z = z - b[2], low = Math.sqrt(X * X + Y * Y + Z * Z) - b[8], k = b[6]; if (b[7] ? low > k - d : low > d + k) continue;
      const u = b[10] * X + b[11] * Y + b[12] * Z, v = b[13] * X + b[14] * Y + b[15] * Z, w = b[16] * X + b[17] * Y + b[18] * Z, a = u * b[3], c = v * b[4], e = w * b[5], k0 = Math.sqrt(a * a + c * c + e * e), k1 = Math.sqrt(a * a * b[3] * b[3] + c * c * b[4] * b[4] + e * e * b[5] * b[5]);
      let q = k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -b[9]; if (b[7]) { q = -q; const h = Math.max(k - Math.abs(d - q), 0) / k; d = Math.max(d, q) + h * h * k * 0.25; } else { const h = Math.max(k - Math.abs(d - q), 0) / k; d = Math.min(d, q) - h * h * k * 0.25; }
    } return rough ? d - rough * noise(x, y, z) : d;
  };
  const cast = (a: number, b: number, c: number): V3 => { let t = far; for (let i = 0; i < 40; i++) { const d = dist(from[0] + a * t, from[1] + b * t, from[2] + c * t); if (d < 0.0025) break; t -= Math.max(d * 0.82, 0.003); if (t < 0.03) { t = 0.03; break; } } return [from[0] + a * t, from[1] + b * t, from[2] + c * t]; };
  const slope = (p: V3): V3 => { const h = 0.012, a = dist(p[0] + h, p[1] - h, p[2] - h), b = dist(p[0] - h, p[1] - h, p[2] + h), c = dist(p[0] - h, p[1] + h, p[2] - h), d = dist(p[0] + h, p[1] + h, p[2] + h), x = a - b - c + d, y = -a - b + c + d, z = -a + b - c + d, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const stains = (o.paint ?? []).flatMap(q => (q.one || Math.abs(q.at[2]) < 1e-4 ? [1] : [1, -1]).map(s => ({ x: q.at[0], y: q.at[1], z: q.at[2] * s, r: 1 / (q.r * q.r), c: lin(q.c, q.lit ?? 1), a: q.a }))), base = lin(o.skin);
  /** Farbe der Haut an einem Punkt. */
  const shade = (p: V3, n: V3): V3 => {
    const near = dist(p[0] + n[0] * 0.07, p[1] + n[1] * 0.07, p[2] + n[2] * 0.07) / 0.07, wide = dist(p[0] + n[0] * 0.24, p[1] + n[1] * 0.24, p[2] + n[2] * 0.24) / 0.24, ao = Math.max(0.16, Math.min(1, near * 0.55 + wide * 0.5));      // Falten und Höhlen liegen im Schatten
    let r = base[0], g = base[1], b = base[2]; for (const q of stains) { const w = q.a * Math.exp(-((p[0] - q.x) ** 2 + (p[1] - q.y) ** 2 + (p[2] - q.z) ** 2) * q.r * 1.6); r += (q.c[0] - r) * w; g += (q.c[1] - g) * w; b += (q.c[2] - b) * w; }
    const z = odd < 1 ? Math.abs(p[2]) : p[2], v = 1 + 0.1 * Math.sin(p[0] * 9 + Math.sin(p[1] * 7) * 2) * Math.sin(p[1] * 8 + z * 11) + 0.07 * Math.sin(p[0] * 31 + p[1] * 27) * Math.sin(z * 29 - p[1] * 13), hot = Math.max(r, g, b) > 1 ? 1 : ao * v;
    return [r * hot, g * hot * (0.9 + 0.1 * ao), b * hot * (0.86 + 0.14 * ao)];
  };
  const [nj, ni] = o.seg, P: number[] = [], N: number[] = [], T: number[] = [], U: number[] = [], I: number[] = [];
  for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) {
    const th = Math.PI * (j / nj) ** 1.18, f = (i / ni) * Math.PI * 2, s = Math.sin(th), p = cast(Math.cos(th), s * Math.sin(f), s * Math.cos(f)), n = slope(p);
    P.push(...p); N.push(...n); T.push(...shade(p, n)); U.push(i / ni, j / nj);
  }
  for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) { const a = j * (ni + 1) + i, b = a + ni + 1; if (j) I.push(a, a + 1, b); if (j < nj - 1) I.push(a + 1, b + 1, b); }
  return { geo: pack(P, N, T, U, I), hit: t => { const x = t[0] - from[0], y = t[1] - from[1], z = t[2] - from[2], l = Math.hypot(x, y, z) || 1, p = cast(x / l, y / l, z / l); return { p, n: slope(p) }; },
    near: at => { let p = at, n = slope(p); for (let i = 0; i < 4; i++) { const d = dist(...p) * 0.9; p = [p[0] - n[0] * d, p[1] - n[1] * d, p[2] - n[2] * d]; n = slope(p); } return { p, n, c: shade(p, n) }; } };
}
function pack(P: number[], N: number[], T: number[], U: number[], I: number[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('tint', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I); return g; }

/** Dieselbe Form für die andere Körperseite. */
export function mirror(g0: THREE.BufferGeometry): THREE.BufferGeometry { const g = g0.clone(), i = g.index!; for (const k of ['position', 'normal']) { const a = g.attributes[k]; for (let q = 0; q < a.count; q++) a.setZ(q, -a.getZ(q)); } for (let q = 0; q < i.count; q += 3) { const t = i.getX(q + 1); i.setX(q + 1, i.getX(q + 2)); i.setX(q + 2, t); } return g; }
/** Schlauch entlang von Punkten: Haarsträhne, Horn, Arm, Finger. `c` sind Farben vom Ansatz bis zur Spitze, `lit` ihre Leuchtkraft. */
export function tube(pts: V3[], rad: number[], n: number, c: number[], lit: number[] = [1], flat = 1, steps = pts.length * 2): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), P: number[] = [], N: number[] = [], T: number[] = [], U: number[] = [], I: number[] = [], mix = (l: number[], t: number) => { const x = t * (l.length - 1), i = Math.min(l.length - 2, Math.floor(x)); return l.length < 2 ? l[0] : l[i] + (l[i + 1] - l[i]) * (x - i); }, cs = c.map(q => lin(q)), F = curve.computeFrenetFrames(steps, false), p = new THREE.Vector3(), v = new THREE.Vector3();
  for (let j = 0; j <= steps; j++) { const t = j / steps, r = mix(rad, t), dr = (mix(rad, Math.min(1, t + 0.04)) - mix(rad, Math.max(0, t - 0.04))) / (0.08 * Math.max(1e-4, curve.getLength())), A = F.normals[j], B = F.binormals[j], G = F.tangents[j], L = mix(lit, t); curve.getPoint(t, p); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); P.push(p.x + (A.x * x + B.x * y * flat) * r, p.y + (A.y * x + B.y * y * flat) * r, p.z + (A.z * x + B.z * y * flat) * r); v.set(A.x * x * flat + B.x * y - G.x * dr, A.y * x * flat + B.y * y - G.y * dr, A.z * x * flat + B.z * y - G.z * dr).normalize(); N.push(v.x, v.y, v.z); for (let q = 0; q < 3; q++) T.push(mix(cs.map(w => w[q]), t) * L); U.push(i / n, t * 2); } }
  for (let j = 0; j < steps; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  return pack(P, N, T, U, I);
}
/** Riss, durch den die Glut scheint: ein schmales Band, das der Haut folgt und an den Enden ausläuft. */
export function crack(f: Flesh, way: V3[], w: number, c: number, lit: number, seed = 1): THREE.BufferGeometry {
  const P: number[] = [], N: number[] = [], T: number[] = [], U: number[] = [], I: number[] = [], L = lin(c, lit), pts: V3[] = []; let s = seed * 7919 + 3; const rn = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5); for (let i = 0; i < way.length - 1; i++) for (let k = 0; k < 4; k++) pts.push([0, 1, 2].map(q => way[i][q] + ((way[i + 1][q] - way[i][q]) * k) / 4 + (i + k ? rn() * w * 3.2 : 0)) as V3); pts.push(way[way.length - 1]);
  const H = pts.map(p => f.hit(p)); H.forEach(({ p, n }, i) => { const a = H[Math.max(0, i - 1)].p, b = H[Math.min(H.length - 1, i + 1)].p, t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], x = n[1] * t[2] - n[2] * t[1], y = n[2] * t[0] - n[0] * t[2], z = n[0] * t[1] - n[1] * t[0], l = Math.hypot(x, y, z) || 1, q = (w * Math.sin(((i + 0.35) / (H.length - 0.3)) * Math.PI) ** 0.7 * (1 + rn() * 0.7)) / l; for (const e of [-1, 1]) { P.push(p[0] + n[0] * 0.012 + x * q * e, p[1] + n[1] * 0.012 + y * q * e, p[2] + n[2] * 0.012 + z * q * e); N.push(...n); T.push(...L); U.push(0, 0); } });
  for (let i = 0; i < H.length - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3); } return pack(P, N, T, U, I);
}
