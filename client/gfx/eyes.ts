// Augen für alle Völker: ein Augapfel mit gewölbter Hornhaut und zwei Lider mit eigener Dicke.
// Iris, Pupille, Glanz und Schatten malt der Shader in `models.ts` (Muster 10), darum bleiben sie auch ganz nah scharf.
import * as THREE from 'three';
import { fine, more } from './models.ts';

/** Alles, was einen Blick ausmacht. Winkel sind im Bogenmass, vom Augapfel aus gesehen. */
export interface Eye {
  /** Farbe der Iris und des Augapfels daneben. */
  iris: number; white: number;
  /** Grösse der Iris (0,62 ist gewöhnlich) und der Pupille (0 bis 1 davon). */
  wide?: number; pupil?: number;
  /** Pupille rund, als senkrechter Schlitz oder liegend. */
  shape?: 'round' | 'slit' | 'bar';
  /** Glut hinter der Iris: 0 gar nicht, 3 stark. */
  glow?: 0 | 1 | 2 | 3;
  /** Blick nach oben und nach rechts vom Wesen. */
  look?: [number, number];
  /** Öffnung oben und unten, halbe Breite. Ist `up` 0, schläft das Auge. */
  up?: number; low?: number; span?: number;
  /** Über 0 streng: Das Oberlid senkt sich zur Nase. Darunter gütig. */
  mood?: number;
  /** Über 0 steigt der äussere Augenwinkel. */
  tilt?: number;
  /** Farbe der Lider, des feuchten Rands und des Wimpernstrichs. */
  lid: number; rim?: number; lash?: number;
  /** Drehung nach aussen, der Rundung des Kopfs nach. */
  turn?: number;
  /** Dicke der Lider, 1 ist gewöhnlich. */
  fat?: number;
  /** Wimpern: Anzahl, Länge in Augengrössen, Farbe. */
  fringe?: { n: number; len: number; c: number };
}
const SHAPE = { round: 0, slit: 1, bar: 2 }, soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pack = (P: number[], T: number[], I: number[], U?: number[], E?: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U ?? new Array((P.length / 3) * 2).fill(0), 2)); g.setAttribute('tint', new THREE.Float32BufferAttribute(T, 3)); if (E) g.setAttribute('eye', new THREE.Float32BufferAttribute(E, 3)); g.setIndex(I); return g; };
const rgb = (c: number, k = 1): [number, number, number] => { const q = new THREE.Color(c); return [q.r * k, q.g * k, q.b * k]; };
/** Der Lidrand: `t` läuft einmal rundherum, 0 ist der äussere Winkel, die Hälfte der innere. */
const edge = (o: Eye) => { const up = o.up ?? 0.5, low = o.low ?? 0.36, w = o.span ?? 0.92, mood = o.mood ?? 0, tilt = o.tilt ?? 0.08; return (t: number): [number, number] => { const c = Math.cos(t), k = Math.sin(t); if (!up) return [w * c, -0.3 * (1 - c * c) + 0.015 * k + tilt * c]; const h = k >= 0 ? up * Math.max(0.12, 1 + mood * 0.7 * c - Math.max(0, mood) * 0.18) : low * (1 - 0.15 * c); return [w * c, Math.sign(k) * h * Math.abs(k) ** 0.86 + tilt * c - 0.05 * Math.max(0, -c) ** 6]; }; };

/** Augapfel. `s` ist 1 für das rechte und -1 für das linke Auge. */
export function globe(r: number, o: Eye, s: number): THREE.BufferGeometry {
  if (o.up === 0) r *= 0.9;      // schläft: Das Lid liegt ganz darüber
  const ia = o.wide ?? 0.62, n = more(22, 0.7), q = fine.q, inner = [0, 0.5, 1], outer = [ia, ia * 1.18, ...[[1.2], [1.0, 1.4], [0.95, 1.12, 1.3, 1.5], [0.9, 1.05, 1.18, 1.32, 1.5]][q]].filter((a, i, l) => !i || a > l[i - 1] + 0.02);
  const P: number[] = [], N: number[] = [], T: number[] = [], U: number[] = [], E: number[] = [], I: number[] = [], turn = (o.turn ?? 0.22) * s, look = o.look ?? [0, 0], Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(1, look[0], look[1]).normalize()), v = new THREE.Vector3(), code = (SHAPE[o.shape ?? 'round'] + 4 * (o.glow ?? 0)) / 15, line = edge(o);
  // Wie tief ein Punkt unter dem Lid liegt: Dort fällt Schatten aufs Auge
  const shade = (x: number, y: number, z: number) => { const el = Math.asin(Math.max(-1, Math.min(1, y))), az = Math.atan2(z * s, x), t = Math.acos(Math.max(-1, Math.min(1, az / (o.span ?? 0.92)))), up = line(t)[1], low = line(-t)[1]; return (0.34 + 0.66 * soft(-0.04, 0.42, up - el)) * (0.72 + 0.28 * soft(-0.04, 0.16, el - low)); };
  const ring = (a: number, c: [number, number, number], bump: number) => { for (let i = 0; i <= n; i++) { const f = (i / n) * Math.PI * 2; v.set(Math.cos(a), Math.sin(a) * Math.sin(f), Math.sin(a) * Math.cos(f)).applyQuaternion(Q); const k = r * bump; P.push(v.x * k, v.y * k, v.z * k); N.push(v.x, v.y, v.z); T.push(...c); U.push((Math.cos(f) * a) / ia, (Math.sin(f) * a) / ia); E.push(code, o.pupil ?? 0.36, shade(v.x, v.y, v.z)); } };
  const ci = rgb(o.iris), cw = rgb(o.white); let rows = 0; const link = () => { const b = rows * (n + 1), a = b - n - 1; for (let i = 0; i < n; i++) I.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i); };
  for (const [j, a] of inner.entries()) { ring(a * ia, ci, 1 + 0.05 * (1 - a * a)); if (j) link(); rows++; } for (const [j, a] of outer.entries()) { ring(a, cw, 1 - 0.3 * soft(1.08, 1.5, a)); if (j) link(); rows++; }
  const g = pack(P, T, I, U, E); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.rotateY(-turn); return g;
}

// Schnitt durch ein Lid, vom feuchten Rand nach aussen: Winkel ab dem Rand, Abstand oben und unten, Farbe (0 Rand, 1 Wimpernstrich, 2 Haut), Helligkeit, Anteil Gesicht
const CUT: [number, number, number, number, number, number][] = [[-0.05, 0.96, 0.96, 0, 0.7, 0], [0, 1.045, 1.025, 0, 1.15, 0], [0.035, 1.1, 1.05, 1, 1, 0], [0.1, 1.135, 1.065, 2, 0.94, 0], [0.22, 1.14, 1.06, 2, 1.04, 0.06], [0.36, 1.1, 1.04, 2, 0.74, 0.2], [0.5, 1.125, 1.045, 2, 0.94, 0.42], [0.74, 1.1, 1.03, 2, 0.97, 0.76], [1.05, 1.02, 1, 2, 1, 1]];
type P3 = [number, number, number];
/** Ober- und Unterlid aus einem Stück, mit Falte und dunklem Wimpernstrich. `skin` liefert den nächsten Punkt der Haut mit ihrer Farbe: Dort läuft das Lid ins Gesicht aus. */
export function lids(r: number, o: Eye, s: number, skin?: (p: P3) => { p: P3; n: P3; c: P3 }): THREE.BufferGeometry {
  const n = more(28, 0.7), cut = fine.q ? CUT : CUT.filter((_, i) => ![3, 5, 6].includes(i)), line = edge(o), P: number[] = [], T: number[] = [], I: number[] = [], fat = o.fat ?? 1, C = [o.rim ?? 0x5a2018, o.lash ?? 0x140a08, o.lid].map(c => rgb(c)), turn = (o.turn ?? 0.22) * s, Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), to = new THREE.Vector3();
  for (const [d, up, low, c, lit, own] of cut) for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, [a, e] = line(t), [a1, e1] = line(t + 0.02), [a0, e0] = line(t - 0.02), l = Math.hypot(a1 - a0, e1 - e0) || 1, k = soft(-0.35, 0.35, Math.sin(t)), D = d * (d > 0.05 ? 0.72 + 0.28 * k : 1), az = a + ((e1 - e0) / l) * D, el = Math.max(-1.5, Math.min(1.5, e - ((a1 - a0) / l) * D)), R = r * (1 + ((low + (up - low) * k) - 1) * (d > 0 && d < 1 ? fat : 1));
    v.set(R * Math.cos(el) * Math.cos(az), R * Math.sin(el), R * Math.cos(el) * Math.sin(az) * s).applyAxisAngle(Y, -turn);
    const w = c === 1 ? 0.35 + 0.65 * k : 1, m = C[c], h = C[2], f = own && skin ? skin([v.x, v.y, v.z]) : null;
    if (f) { v.lerp(to.set(...f.n).multiplyScalar(own < 1 ? 0 : -0.03 * r).add(new THREE.Vector3(...f.p)), own ** 1.6); if (own < 1 && v.length() < r * 1.02) v.setLength(r * 1.02); }
    P.push(v.x, v.y, v.z); for (let j = 0; j < 3; j++) { const q = (m[j] * w + h[j] * 0.7 * (1 - w)) * lit; T.push(f ? q + (f.c[j] - q) * own : q); }
  }
  for (let j = 1; j < cut.length; j++) for (let i = 0; i < n; i++) { const a = (j - 1) * n + i, b = (j - 1) * n + ((i + 1) % n), c = a + n, d = b + n; if (s > 0) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
  const g = pack(P, T, I); g.computeVertexNormals(); return g;
}

/** Wege für die Wimpern: vom Rand des Oberlids nach aussen, bei geschlossenem Auge nach unten. */
export function lashes(r: number, o: Eye, s: number): [number, number, number][][] {
  const f = o.fringe; if (!f) return []; const line = edge(o), turn = (o.turn ?? 0.22) * s, n = Math.max(3, Math.round(f.n * [0.5, 0.8, 1, 1.3][fine.q])), down = !(o.up ?? 1);
  return Array.from({ length: n }, (_, i) => { const u = i / (n - 1), t = (0.04 + u * 0.72) * Math.PI, [az, e] = line(t), l = f.len * r * (1.05 - 0.55 * u), d = new THREE.Vector3(Math.cos(e) * Math.cos(az), Math.sin(e), Math.cos(e) * Math.sin(az) * s), out = 0.75 * Math.cos(t), go = (a: number, b: number): [number, number, number] => { const v = d.clone().multiplyScalar(r * 1.09 + l * a).add(new THREE.Vector3(0, (down ? -0.8 : 1) * l * b, s * out * l * b)).applyAxisAngle(new THREE.Vector3(0, 1, 0), -turn); return [v.x, v.y, v.z]; }; return [go(0, 0), go(0.42, 0.2), go(0.6, 0.75)]; });
}
