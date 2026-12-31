// Entwurf für den neuen Oger: ein aufrechter, fetter Kriegshäuptling, Boss der Wellen 10 und 14. Der Bauch hängt über einen breiten Gurt, der kahle Kopf sitzt ohne Hals zwischen den Schultern.
// Der Troll ist gewachsen, der Oger ist gerüstet: Alles an ihm ist gemacht oder erbeutet, aus Leder, Nieten, Eisen, Ketten und Knochen. Die Keule liegt fest in der Faust.
// Zwei Fassungen: Schlächter (Welle 10) mit Lederschürze, Beil und Fleischhaken, Kriegsherr (Welle 14) mit gehörntem Helm, Pelzkragen und Eisenplatten.
// Er hat dieselben Gelenke wie der bisherige Oger in `creeps.ts`, darum läuft er mit demselben Gang. Im Spiel steht er noch nicht.
import * as THREE from 'three';
import { Build, G } from './creeps.ts';
import type { Draw } from './creeps.ts';
import { fine } from './models.ts';
import type { Mat } from './models.ts';
import { flesh, mirror, tube } from './flesh.ts';
import type { Blob, Flesh, Shape3, Stain, V3 } from './flesh.ts';
import { globe, lids } from './eyes.ts';
import type { Eye } from './eyes.ts';
import { O, seg, tone, blend, set, models, HORN } from './brut.ts';
import type { Add, Entwurf, Tier } from './brut.ts';

/** `bulk`: Breite des Rumpfs, `limb`: Dicke der Glieder. `iron`: Farben des Eisens von tief bis hell, `trim`: Beschläge, `rag`: Tuch. */
interface Look { skin: number; dark: number; pale: number; red: number; bulk: number; limb: number; tusk: number; brow: number; hide: number; iron: number[]; trim: number; rag: number; eye: Partial<Eye> }
const LOOK: Record<1 | 2, Look> = {
  1: { skin: 0xd2763a, dark: 0x90422a, pale: 0xeca468, red: 0xb8482e, bulk: 1, limb: 1, tusk: 0.44, brow: 1, hide: 0x6e4022, iron: [0x4a4e5c, 0x8e96aa, 0xc4cad8], trim: 0xd8a040, rag: 0x8a5a34, eye: { iris: 0xf2b41c, white: 0xe4d4a8, wide: 0.72, pupil: 0.36, glow: 0, up: 0.44, low: 0.32, mood: 0.8 } },
  2: { skin: 0xbe6032, dark: 0x742f20, pale: 0xd88e58, red: 0xa03622, bulk: 1.05, limb: 1.1, tusk: 0.6, brow: 1.2, hide: 0x4a2c1e, iron: [0x34363f, 0x70768a, 0xa8aec0], trim: 0xe0a83c, rag: 0x6e1a1a, eye: { iris: 0xffa81c, white: 0xd8bc88, wide: 0.72, pupil: 0.32, glow: 1, up: 0.42, low: 0.3, mood: 0.9 } },
};
const TUSK = [0x7a5c3a, 0xd8c08c, 0xf4e8c8], BONE = [0x8a7450, 0xd8c8a0, 0xf0e6c8], NAIL = [0x4a3424, 0xa88c64, 0xd0b88c], SCAR = 0xf0b49a, STEEL = [0x5a6070, 0xaab2c4, 0xe4e8f2];

// ---------- Rechnen ----------
const go = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], rgb = (c: number, k = 1): V3 => { const q = new THREE.Color(c); return [q.r * k, q.g * k, q.b * k]; };
const chance = (seed: number) => { let s = seed * 7919 + 3; return () => (s = (s * 16807) % 2147483647) / 2147483647; }, soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, some = (n: number) => Math.max(2, Math.round(n * [0.3, 0.6, 1, 1.5][fine.q]));
/** Weiches Rauschen, das keine Richtung bevorzugt. */
const mist = (p: V3, f: number, s = 0) => (Math.sin(p[0] * f + s + 1.7 * Math.sin(p[1] * f * 0.8 + s)) + Math.sin(p[1] * f * 1.1 + 2 + 1.5 * Math.sin(p[2] * f * 0.9 + s)) + Math.sin(p[2] * f * 0.95 + 4 + 1.6 * Math.sin(p[0] * f * 0.7 + s))) / 3;
/** Speckrollen: breite Wülste mit engen Falten dazwischen. Ist die Feinheit klein, bleibt die Haut glatt. */
const rolls = (x: number) => Math.min(1, Math.sqrt(Math.sin(x) ** 2 + 0.012) * 1.15) ** 0.62, DEEP = () => [0, 0.5, 1, 1][fine.q];
/** Teilung, der eingestellten Feinheit angepasst. */
const cut = (n: number, least = 3) => Math.max(least, Math.round(n * [0.32, 0.54, 0.86, 1.22][fine.q]));

// ---------- Netze ----------
/** Formt einen Körperteil in Grösse 1 und verkleinert ihn dann: So stimmen Poren und Schatten auch an kleinen Teilen. */
function form(o: Shape3, Z: number): Pick<Flesh, 'geo' | 'hit'> { const b = (v: V3): V3 => [v[0] * Z, v[1] * Z, v[2] * Z], f = flesh({ ...o, from: b(o.from ?? O), far: (o.far ?? 0.9) * Z, blobs: o.blobs.map(q => ({ ...q, at: b(q.at), r: b(q.r), k: (q.k ?? 0.04) * Z })), paint: (o.paint ?? []).map(q => ({ ...q, at: b(q.at), r: q.r * Z })) }); f.geo.scale(1 / Z, 1 / Z, 1 / Z); return { geo: f.geo, hit: t => { const { p, n } = f.hit(b(t)); return { p: [p[0] / Z, p[1] / Z, p[2] / Z], n }; } }; }
/** Hebt jede Ecke eines Netzes um `h` aus der Haut und rechnet ihre Richtung neu, darum bleibt es ohne Naht. `col` liefert die Helligkeit. */
function swell(g0: THREE.BufferGeometry, h: (p: V3) => number, col: (p: V3) => number): THREE.BufferGeometry {
  const g = g0.clone(), A = g.attributes.position, N = g.attributes.normal, T = g.attributes.tint, e = 0.004;
  for (let i = 0; i < A.count; i++) { const p: V3 = [A.getX(i), A.getY(i), A.getZ(i)], n: V3 = [N.getX(i), N.getY(i), N.getZ(i)], d = h(p), D: V3 = [(h([p[0] + e, p[1], p[2]]) - d) / e, (h([p[0], p[1] + e, p[2]]) - d) / e, (h([p[0], p[1], p[2] + e]) - d) / e], w = D[0] * n[0] + D[1] * n[1] + D[2] * n[2], m = unit([n[0] - D[0] + n[0] * w, n[1] - D[1] + n[1] * w, n[2] - D[2] + n[2] * w]), c = col(p); A.setXYZ(i, ...go(p, n, d)); N.setXYZ(i, ...m); T.setXYZ(i, T.getX(i) * c, T.getY(i) * c, T.getZ(i) * c); }
  return g;
}
/** Netz aus einer Formel. `u` läuft über `n` Teile, `v` über `m` Reihen, aussen ist dort, wohin u × v zeigt. `ring` schliesst `u` zum Kreis. */
function grid(n: number, m: number, f: (u: number, v: number) => V3, col: (u: number, v: number, p: V3) => V3, ring = false, vs?: number[]): THREE.BufferGeometry {
  const P: number[] = [], T: number[] = [], U: number[] = [], I: number[] = [], w = ring ? n : n + 1, M = vs ? vs.length - 1 : m;
  for (let j = 0; j <= M; j++) for (let i = 0; i < w; i++) { const u = i / n, v = vs ? vs[j] : j / m, p = f(u, v); P.push(...p); T.push(...col(u, v, p)); U.push(ring ? Math.abs(u * 2 - 1) * 2 : u, v); }
  for (let j = 0; j < M; j++) for (let i = 0; i < n; i++) { const a = j * w + i, b = j * w + ((i + 1) % w), c = a + w, d = b + w; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('tint', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Drehkörper um die Y-Achse, etwa für Eisenreifen und Kuppeln. `prof` läuft aussen von unten nach oben: Radius, Höhe, Farbe. `n` Teile rundum, `sz` macht ihn zur Ellipse. */
function turned(prof: [number, number, number][], n: number, sz = 1, dent = 0): THREE.BufferGeometry { const N = cut(n, 5), k = prof.length - 1, at = (v: number) => prof[Math.round(v * k)]; return grid(N, k, (u, v) => { const a = u * Math.PI * 2, [r, y] = at(v), R = r * (1 + dent * mist([Math.cos(a) * 1.3, y * 7, Math.sin(a) * 1.3], 4)); return [Math.cos(a) * R, y, -Math.sin(a) * R * sz]; }, (_, v, p) => rgb(at(v)[2], 0.88 + 0.2 * mist(p, 17)), true); }
/** Flaches Band, das einer Fläche folgt: Riemen, Gurte, Narben. `w` ist die halbe Breite, `h` die Dicke. */
function strap(way: { p: V3; n: V3 }[], w: number | ((t: number) => number), h: number, c: number, edge = 0.55): THREE.BufferGeometry {
  const X = [-1, -0.86, -0.3, 0.3, 0.86, 1], H = [-0.6, 0.75, 1, 1, 0.75, -0.6], S = way.map(({ p, n }, i) => { const a = way[Math.max(0, i - 1)].p, b = way[Math.min(way.length - 1, i + 1)].p; return { p, n, b: unit(cross(go(b, a, -1), n)) }; });
  return grid(5, way.length - 1, (u, v) => { const { p, n, b } = S[Math.round(v * (way.length - 1))], i = Math.round(u * 5), W = typeof w === 'number' ? w : w(v); return go(go(p, b, X[i] * W), n, H[i] * h); }, (u, _, p) => { const i = Math.round(u * 5); return rgb(c, (i === 0 || i === 5 ? edge * 0.7 : i === 1 || i === 4 ? edge : 1) * (0.92 + 0.22 * mist(p, 26))); });
}
/** Schlauch durch Punkte mit fester Teilung: `n` Ecken rundum, `m` Schritte. */
const cord = (pts: V3[], rad: number[], c: number[], n: number, m: number, flat = 1) => tube(pts, rad, cut(n), c, [1], flat, cut(m, 2));
/** Fertige Form einfärben. */
const dye = (g: THREE.BufferGeometry, c: number) => { const q = rgb(c), n = g.attributes.position.count; g.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => q[i % 3]), 3)); return g; };
/** Lage im Raum: `x` und `y` sind die Richtungen der eigenen Achsen, `y` richtet sich nach `x`. */
const place = (at: V3, x: V3, y: V3) => { const X = unit(x), k = X[0] * y[0] + X[1] * y[1] + X[2] * y[2], Y = unit(go(y, X, -k)), Z = cross(X, Y); return new THREE.Matrix4().makeBasis(new THREE.Vector3(...X), new THREE.Vector3(...Y), new THREE.Vector3(...Z)).setPosition(...at); };
/** Stellt die Y-Achse einer Form in Richtung `n`. */
const upon = (g: THREE.BufferGeometry, at: V3, n: V3) => { const a: V3 = Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1], N = unit(n); return g.applyMatrix4(place(at, go(a, N, -(a[0] * N[0] + a[1] * N[1] + a[2] * N[2])), N)); };

// ---------- Beschläge ----------
type Part = [Mat, THREE.BufferGeometry];
const rivet = (p: V3, n: V3, r: number, c: number): Part[] => fine.q ? [['metal', upon(dye(new THREE.SphereGeometry(r, cut(7, 4), cut(2, 2), 0, Math.PI * 2, 0, Math.PI / 2), c), go(p, n, -r * 0.15), n)]] : [];
/** Eisendorn mit breitem Fuss. */
const spike = (p: V3, n: V3, l: number, r: number, c: number[] = STEEL, m: Mat = 'metal'): Part => { const N = unit(n); return [m, cord([go(p, N, -r * 0.5), go(p, N, l * 0.2), go(p, N, l * 0.6), go(p, N, l)], [r * 1.25, r * 0.86, r * 0.42, r * 0.04], c, 8, 4)]; };
/** Kette entlang von Punkten: Die Glieder stehen abwechselnd quer. In der groben Form ist sie ein Seil. */
function chain(pts: V3[], r: number, c: number): Part[] {
  if (!fine.q) return [['metal', tube(pts, [r * 0.5], 3, [c], [1], 1, pts.length)]]; const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = Math.max(2, Math.round(curve.getLength() / (r * 1.55)));
  return Array.from({ length: n + 1 }, (_, i): Part => { const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), T: V3 = [t.x, t.y, t.z], a: V3 = Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], s = unit(cross(T, a)), q = cross(T, s), g = new THREE.TorusGeometry(r, r * 0.3, cut(4, 3), cut(9, 6)); g.scale(1.25, 0.85, 1); g.applyMatrix4(place([p.x, p.y, p.z], T, i % 2 ? s : q)); return ['metal', dye(g, tone(c, i % 2 ? 0.8 : 1.05))]; });
}
/** Schädel eines erlegten Tiers, Blick entlang +X, mit Hörnern oder Hauern. */
function trophy(horns: boolean): Part[] {
  const g = flesh({ from: [-0.05, 0, 0], seg: seg(16, 17), skin: 0xb8a47c, rough: 0.02, blobs: [{ at: [-0.2, 0.2, 0], r: [0.72, 0.6, 0.62], one: true }, { at: [0.5, -0.1, 0], r: [0.62, 0.3, 0.3], k: 0.25, one: true, rz: -0.2 }, { at: [0.2, -0.05, 0.42], r: [0.4, 0.14, 0.16], k: 0.12, ry: 0.4 }, { at: [0.42, 0.24, 0.42], r: [0.3, 0.2, 0.26], k: 0.06, cut: true }, { at: [1.05, 0.0, 0.07], r: [0.2, 0.12, 0.07], k: 0.05, cut: true }, { at: [0.6, -0.36, 0], r: [0.6, 0.1, 0.5], k: 0.05, cut: true, one: true }], paint: [{ at: [0.35, 0.24, 0.38], r: 0.3, c: 0x1c120c, a: 1 }, { at: [1.02, 0, 0.06], r: 0.16, c: 0x1c120c, a: 0.95 }, { at: [-0.5, -0.3, 0], r: 0.6, c: BONE[0], a: 0.8, one: true }, { at: [0.5, -0.4, 0], r: 0.35, c: BONE[0], a: 0.7, one: true }] }).geo, l: Part[] = [['skin1', g]];
  for (const s of [1, -1]) { l.push(['skin', horns ? cord([[-0.25, 0.5, 0.35 * s], [-0.35, 0.75, 0.75 * s], [-0.2, 1.15, 1.0 * s], [0.05, 1.5, 0.9 * s]], [0.17, 0.15, 0.1, 0.01], HORN, 7, 7) : cord([[0.75, -0.15, 0.2 * s], [0.95, -0.4, 0.3 * s], [0.95, -0.72, 0.28 * s]], [0.09, 0.08, 0.01], TUSK, 6, 4)]); if (fine.q > 2) for (let i = 0; i < 3; i++) l.push(['skin', cord([[0.3 + i * 0.2, -0.2, (0.27 - i * 0.03) * s], [0.32 + i * 0.2, -0.42, (0.28 - i * 0.03) * s]], [0.07, 0.03], BONE, 5, 2)]); }
  return l;
}
/** Setzt eine Gruppe von Teilen an ihren Platz. */
const fix = (add: Add, l: Part[], m?: THREE.Matrix4, left = false) => { for (const [k, g] of l) { const q = m ? g.clone().applyMatrix4(m) : g; set(add, k, left ? mirror(q) : q, O, O, 1, k === 'metal' ? 1.35 : 1.12); } };

// ---------- Kopf ----------
/** Kopf in Kopfradien um seine Mitte: breiter Kiefer, kleiner Schädel, kein Hals. */
const HEAD: V3 = [0.3, 1.47, 0], R = 0.27, EYE: V3 = [0.72, 0.16, 0.34], EYES = 0.175;
function skull(o: Look): Shape3 {
  const w = o.brow, B: Blob[] = [
    { at: [-0.16, 0.2, 0], r: [0.78, 0.68, 0.7], one: true }, { at: [-0.62, -0.25, 0], r: [0.62, 0.66, 0.7], k: 0.3, one: true },
    // Kiefer und Backen: Hier ist der Kopf am breitesten
    { at: [0.12, -0.46, 0], r: [0.68, 0.42, 0.9], k: 0.26, one: true }, { at: [0.62, -0.56, 0], r: [0.36, 0.24, 0.58], k: 0.16, one: true }, { at: [0.4, -0.24, 0.52], r: [0.32, 0.29, 0.26], k: 0.16 }, { at: [0.62, -0.2, 0], r: [0.36, 0.24, 0.44], k: 0.16, one: true },
    // Doppelkinn: zwei Rollen, die auf der Brust aufliegen
    { at: [0.36, -0.9, 0], r: [0.52, 0.22, 0.7], k: 0.07, one: true }, { at: [0.12, -1.16, 0], r: [0.6, 0.26, 0.84], k: 0.07, one: true },
    // Stirnwulst, zur Nase hin tief
    { at: [0.7, 0.42, 0.32], r: [0.27, 0.15 * w, 0.37], k: 0.13, rx: -0.33, ry: 0.38 }, { at: [0.8, 0.33, 0], r: [0.16, 0.14 * w, 0.18], k: 0.12, one: true },
    // Nase: oft gebrochen, flach gedrückt, mit weiten Flügeln
    { at: [0.86, 0.18, 0], r: [0.13, 0.2, 0.12], k: 0.1, one: true }, { at: [0.98, -0.02, 0], r: [0.19, 0.15, 0.17], k: 0.1, one: true }, { at: [0.94, -0.08, 0.19], r: [0.17, 0.13, 0.12], k: 0.06 },
    { at: [0.98, 0.15, 0.4], r: [0.3, 0.17, 0.22], k: 0.1, cut: true }, { at: [1.13, -0.08, 0.1], r: [0.09, 0.075, 0.062], k: 0.03, cut: true },
    // Maul: ein breiter Spalt mit hängenden Winkeln, darunter die vorgeschobene Lippe
    { at: [0.86, -0.38, 0], r: [0.46, 0.04, 0.5], k: 0.035, cut: true, one: true }, { at: [0.6, -0.43, 0.52], r: [0.34, 0.038, 0.2], k: 0.04, cut: true, rx: 0.4, ry: 0.4 }, { at: [0.9, -0.52, 0], r: [0.13, 0.085, 0.42], k: 0.06, one: true }, { at: [0.88, -0.27, 0.2], r: [0.13, 0.075, 0.2], k: 0.06, rx: 0.2 },
    // Falten: von der Nase zum Mundwinkel, zornig über der Nase, quer über die Stirn
    { at: [0.86, -0.17, 0.36], r: [0.2, 0.03, 0.17], k: 0.06, cut: true, rx: 0.85 }, { at: [0.97, 0.38, 0.055], r: [0.1, 0.13, 0.017], k: 0.045, cut: true, rx: 0.15 }, { at: [0.7, 0.0, 0.42], r: [0.16, 0.05, 0.16], k: 0.05, rx: 0.12 },
    ...[0, 1].map((i): Blob => ({ at: [0.5 - i * 0.15, 0.7 + i * 0.09, 0], r: [0.12, 0.022, 0.42], k: 0.05, cut: true, one: true, rz: 0.75 })),
  ];
  const P: Stain[] = [
    { at: [0.8, -0.65, 0], r: 0.42, c: o.pale, a: 0.8, one: true }, { at: [0.45, -0.95, 0], r: 0.45, c: o.pale, a: 0.7, one: true }, { at: [0.72, -0.2, 0.36], r: 0.24, c: o.pale, a: 0.35 }, { at: [1.1, -0.02, 0], r: 0.26, c: o.red, a: 0.75, one: true }, { at: [0.55, -0.22, 0.72], r: 0.24, c: o.red, a: 0.4 },
    { at: [-0.35, 0.75, 0], r: 0.6, c: o.dark, a: 0.55, one: true }, { at: [-0.9, -0.2, 0], r: 0.6, c: o.dark, a: 0.6, one: true }, { at: [0.85, 0.16, 0.38], r: 0.24, c: o.dark, a: 0.85 }, { at: [0.98, 0.36, 0], r: 0.12, c: o.dark, a: 0.5, one: true },
    { at: [0.95, -0.38, 0.15], r: 0.17, c: 0x4a1814, a: 0.85 }, { at: [0.85, -0.4, 0.42], r: 0.14, c: 0x4a1814, a: 0.8 }, { at: [1.13, -0.09, 0.1], r: 0.085, c: 0x2c100a, a: 0.95 }, { at: [0.98, -0.52, 0.2], r: 0.15, c: o.red, a: 0.4 }, { at: [0.1, -0.35, 0.8], r: 0.3, c: o.dark, a: 0.3 },
  ];
  return { from: [0.22, -0.38, 0], far: 2.3, seg: seg(54, 52), skin: o.skin, rough: 0.009, blobs: B, paint: P };
}
/** Ohr: klein, dick und zerfetzt. Spitze nach oben gebaut. */
const ear = (o: Look): THREE.BufferGeometry => flesh({ from: [-0.06, -0.1, 0], far: 1.6, seg: seg(16, 20), skin: o.skin, rough: 0.012, blobs: [{ at: [0, -0.45, 0], r: [0.24, 0.5, 0.34], one: true }, { at: [0, 0.1, 0.02], r: [0.17, 0.62, 0.46], k: 0.2, one: true }, { at: [-0.03, 0.66, 0.08], r: [0.1, 0.36, 0.2], k: 0.18, one: true }, { at: [0.22, 0.02, 0.02], r: [0.18, 0.46, 0.28], k: 0.08, cut: true, one: true }, { at: [0, 0.4, 0.55], r: [0.4, 0.09, 0.26], k: 0.04, cut: true, one: true, rx: -0.4 }, { at: [0, 0.72, -0.14], r: [0.4, 0.07, 0.16], k: 0.04, cut: true, one: true, rx: 0.5 }], paint: [{ at: [0.05, 0, 0], r: 0.4, c: o.red, a: 0.75, one: true }, { at: [-0.05, 1.0, 0.1], r: 0.36, c: o.dark, a: 0.8, one: true }] }).geo;

function head(b: Build, t: 1 | 2, o: Look) {
  const H = b.part('head', [0.16, 1.32, 0], 'chest'), f = flesh(skull(o)), M = new THREE.Matrix4().makeScale(R, R, R).setPosition(...HEAD), on = (l: Part[]) => fix(H, l, M), line = (m: Mat, pts: V3[], rad: number[], c: number[], n = 8, k = 7) => on([[m, cord(pts, rad, c, n, k)]]);
  // Speckfalten im Nacken
  const nape = (p: V3) => soft(-0.35, -0.75, p[0]) * soft(0.5, 0.1, p[1]) * DEEP(), fold = (p: V3) => rolls(p[1] * 6.6 + 0.5 * Math.sin(Math.abs(p[2]) * 4)); on([['skin1', swell(f.geo, p => 0.09 * nape(p) * (fold(p) - 0.6), p => 1 - 0.5 * nape(p) * (1 - fold(p)))]]);
  const E: Eye = { iris: 0xf2b41c, white: 0xe4d4a8, shape: 'round', lid: blend(o.skin, o.dark, 0.45), rim: 0x7a2c1c, lash: 0x1c0e08, turn: 0.32, tilt: 0.1, span: 0.98, fat: 1.35, ...o.eye };
  for (const s of [1, -1]) {
    const p: V3 = [EYE[0], EYE[1], EYE[2] * s], at = go(HEAD, p, R); set(H, 'eye', globe(EYES, E, s), at, O, R); set(H, 'skin1', lids(EYES, E, s, q => { const n = f.near([q[0] + p[0], q[1] + p[1], q[2] + p[2]]); return { ...n, p: [n.p[0] - p[0], n.p[1] - p[1], n.p[2] - p[2]] }; }), at, O, R);
    // Zwei grosse Hauer von unten, dazwischen stumpfe Zähne
    const T = o.tusk, w = 0.085 + t * 0.014; line('skin', [[0.82, -0.56, 0.36 * s], [0.97, -0.42 + T * 0.08, 0.42 * s], [1.03, -0.42 + T * 0.55, (0.46 + T * 0.12) * s], [0.97, -0.42 + T, (0.47 + T * 0.18) * s]], [w, w * 1.05, w * 0.72, 0.008], TUSK, 11, 9);
    for (const [x, z, l] of [[0.98, 0.08, 0.1], [0.96, 0.22, 0.085]] as const) line('skin', [[x - 0.02, -0.5, z * s], [x, -0.4, z * s], [x - 0.02, -0.38 + l, z * s]], [0.062, 0.058, 0.026], [0x8a6c44, 0xc8ac78, 0xdcc898], 7, 4);
    const N = b.part(s > 0 ? 'earR' : 'earL', [0.24, 1.5, s * 0.27], 'head'), g = ear(o); set(N, 'skin1', s > 0 ? g : mirror(g), [0.25, 1.475, s * 0.255], [s * 1.4, s * 0.12, 0.35], 0.128);
    if (s < 0 && fine.q) for (let i = 0; i < t + 1; i++) { const r = new THREE.TorusGeometry(0.026, 0.0065, cut(7, 4), cut(18, 9)); set(N, 'metal', dye(r, o.trim), [0.24 - i * 0.014, 1.485 + i * 0.022, -0.335 - i * 0.037], [0.35, 0.2, 0], 1, 1.4); }
  }
  // Narben: heller Wulst, der der Haut folgt, mit den Stichen der Naht
  const scar = (a: V3, m: V3, e: V3, w: number, st = 0) => { const way = Array.from({ length: cut(9, 4) }, (_, i, l = cut(9, 4)) => { const u = i / (l - 1), q = [0, 1, 2].map(k => a[k] * (1 - u) ** 2 + 2 * m[k] * u * (1 - u) + e[k] * u * u) as V3; return f.hit(q); }); on([['skin1', strap(way, v => w * (0.25 + Math.sin(Math.PI * v) ** 0.6), 0.02, SCAR, 0.72)]]); if (fine.q > 1) for (let i = 0; i < st; i++) { const h = way[Math.round(((i + 0.7) / (st + 0.4)) * (way.length - 1))], g = way[Math.max(0, way.indexOf(h) - 1)], b = unit(cross(go(h.p, g.p, -1), h.n)); line('skin1', [go(go(h.p, b, -w * 2.6), h.n, -0.01), go(h.p, h.n, 0.03), go(go(h.p, b, w * 2.6), h.n, -0.01)], [0.014], [0x5a2a1c], 4, 4); } };
  scar([0.72, -0.06, -0.62], [0.72, -0.2, -0.72], [0.55, -0.42, -0.86], 0.036, 3); if (t === 1) { scar([0.5, 0.8, -0.24], [0.8, 0.62, -0.34], [0.9, 0.38, -0.36], 0.03); scar([-0.1, 1, 0.1], [0.3, 0.98, 0.3], [0.45, 0.8, 0.42], 0.036, 4); } else { scar([0.72, -0.05, 0.6], [0.8, -0.2, 0.66], [0.7, -0.3, 0.8], 0.03, 2); }
  if (t === 2) helm(on, o);
}
/** Gehörnter Eisenhelm: Er sitzt über dem Stirnwulst, Gesicht und Ohren bleiben frei. */
function helm(on: (l: Part[]) => void, o: Look) {
  // Rand: vorn hoch über den Brauen, über den Ohren und im Nacken tiefer
  const rim = (a: number) => 0.33 + 0.25 * soft(-0.3, 0.75, Math.cos(a)), dome = (a: number, v: number, g = 0): V3 => { const y0 = rim(a), e = v * Math.PI / 2, c = Math.cos(e) ** 0.8; return [-0.12 + Math.cos(a) * (0.93 + g) * c, y0 + (1.02 + g - y0) * Math.sin(e), -Math.sin(a) * (0.83 + g) * c]; }, [, mid, hi] = o.iron;
  on([['metal', grid(cut(36, 10), cut(11, 5), (u, v) => dome(u * Math.PI * 2, v), (_, v, p) => rgb(blend(mid, 0x6a4028, 0.35 * soft(0, 0.7, mist(p, 5, 2))), 0.62 + 0.3 * v + 0.12 * mist(p, 14)), true)]]);
  const ring = Array.from({ length: cut(36, 12) + 1 }, (_, i, n = cut(36, 12)) => { const a = (i / n) * Math.PI * 2, p = dome(a, 0.05, 0.01); return { p, n: unit([p[0] + 0.12, 0.12, p[2]]) }; }); on([['metal', strap(ring, 0.1, 0.05, o.trim, 0.6)]]);
  for (const a0 of [0, Math.PI / 2]) { const way = Array.from({ length: cut(17, 7) }, (_, i, n = cut(17, 7)) => { const v = (i / (n - 1)) * 2 - 1, a = v < 0 ? a0 : a0 + Math.PI, p = dome(a, 1 - Math.abs(v), 0.012); return { p, n: unit([p[0] + 0.12, (p[1] - 0.3) * 1.2, p[2]]) }; }); on([['metal', strap(way, 0.085, 0.05, hi, 0.6)]]); for (let i = 2; i < way.length - 2; i += 2) if (Math.abs(i - (way.length - 1) / 2) > 1) on(rivet(go(way[i].p, way[i].n, 0.05), way[i].n, 0.036, o.trim)); }
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2, p = dome(a, 0.05, 0.055); on(rivet(p, unit([p[0] + 0.12, 0.1, p[2]]), 0.034, hi)); }
  on([spike([-0.12, 1.02, 0], [0, 1, 0], 0.36, 0.12, o.iron)]);
  for (const s of [1, -1]) { const P = (x: number, y: number, z: number): V3 => [x, y, z * s]; on([['skin', cord([P(-0.1, 0.6, 0.6), P(-0.12, 0.66, 0.98), P(-0.1, 0.86, 1.4), P(0.02, 1.26, 1.64), P(0.22, 1.66, 1.6)], [0.23, 0.215, 0.18, 0.115, 0.008], [0x3a2a20, 0x8a7050, 0xd8c8a0, 0xf4ecd4], 14, 18)]]);
    for (const [k, r] of [[0, 0.275], [0.17, 0.225]] as const) on([['metal', upon(turned([[r * 0.8, -0.06, o.iron[0]], [r * 1.04, -0.06, o.trim], [r * 1.06, 0, o.trim], [r, 0.055, o.trim], [r * 0.7, 0.07, o.iron[0]]], 18), P(-0.105, 0.625 + k * 0.3, 0.74 + k), [0, 0.2 + k, s])]]); }
}

// ---------- Rumpf ----------
/** Umriss des Gurts: Halbachsen nach vorn und zur Seite. */
const BELT = (o: Look): [number, number] => [0.47 * o.bulk, 0.485 * o.bulk], onBelt = (o: Look, a: number, y: number, out = 0): V3 => { const [x, z] = BELT(o); return [Math.cos(a) * (x + out), y, Math.sin(a) * (z + out)]; };
function torso(b: Build, t: 1 | 2, o: Look) {
  const B = b.part('body', [0, 0.52, 0], ''), C = b.part('chest', [-0.02, 0.8, 0]), U = b.part('belly', [0.05, 0.82, 0], 'chest'), w = o.bulk, Z = 1.7;
  set(B, 'skin1', form({ from: [0, 0.5, 0], seg: seg(14, 22), skin: blend(o.skin, o.dark, 0.45), rough: 0.008, blobs: [{ at: [0, 0.53, 0], r: [0.43 * w, 0.2, 0.455 * w], one: true }, { at: [-0.14, 0.44, 0.17], r: [0.24, 0.17, 0.2], k: 0.08 }] }, Z).geo);
  // Brustkorb unter Speck, der Nacken steigt ohne Hals zum Kopf
  const chest = form({ from: [0, 0.95, 0], far: 1, seg: seg(40, 46), skin: o.skin, rough: 0.012, blobs: [
    { at: [-0.05, 0.92, 0], r: [0.42 * w, 0.36, 0.5 * w], one: true }, { at: [-0.05, 0.71, 0], r: [0.43 * w, 0.19, 0.49 * w], k: 0.1, one: true }, { at: [-0.14, 1.17, 0], r: [0.32 * w, 0.25, 0.47 * w], k: 0.14, one: true }, { at: [-0.02, 1.13, 0.42 * w], r: [0.2, 0.19, 0.17], k: 0.12 }, { at: [0, 1.32, 0], r: [0.28 * w, 0.2, 0.3 * w], k: 0.16, one: true },
    { at: [0.25, 1.05, 0.2], r: [0.2, 0.15, 0.225], k: 0.07, rz: -0.25 }, { at: [0.46, 1.1, 0], r: [0.16, 0.2, 0.02], k: 0.07, cut: true, one: true }, { at: [-0.5, 0.95, 0], r: [0.12, 0.36, 0.028], k: 0.08, cut: true, one: true }, { at: [-0.44, 1.06, 0.2], r: [0.12, 0.16, 0.17], k: 0.1 }],
    paint: [{ at: [0.42, 1.02, 0.2], r: 0.2, c: o.pale, a: 0.6 }, { at: [0.3, 1.2, 0], r: 0.2, c: o.pale, a: 0.4, one: true }, { at: [-0.45, 1.1, 0], r: 0.45, c: o.dark, a: 0.6, one: true }, { at: [0.445, 1.0, 0.24], r: 0.045, c: o.red, a: 0.9 }, { at: [0, 0.6, 0.45], r: 0.2, c: o.dark, a: 0.4 }, ...(t === 2 ? [{ at: [-0.18, 1.4, 0], r: 0.36, c: FUR2[0], a: 1, one: true }, { at: [-0.14, 1.32, 0.3], r: 0.22, c: FUR2[0], a: 0.9 }] as Stain[] : [])] }, Z);
  // Speckrollen an den Flanken und im Rücken
  const flank = (p: V3) => soft(0.98, 0.86, p[1]) * soft(0.3, 0.1, p[0]) * DEEP(), fold = (p: V3) => rolls(p[1] * 21 + 0.9 * Math.sin(p[0] * 5 + Math.abs(p[2]) * 3) + 1.2); set(C, 'skin1', swell(chest.geo, p => 0.028 * flank(p) * (fold(p) - 0.55), p => 1 - 0.45 * flank(p) * (1 - fold(p))));
  // Der Bauch ist ein eigenes Teil und wippt. Er steckt tief im Rumpf und hängt über den Gurt
  const belly = form({ from: [0.16, 0.79, 0], seg: seg(32, 38), skin: o.skin, rough: 0.01, blobs: [{ at: [0.15, 0.81, 0], r: [0.46 * w, 0.31, 0.45 * w], one: true }, { at: [0.25, 0.7, 0], r: [0.41 * w, 0.215, 0.4 * w], k: 0.12, one: true }, { at: [0.67 * w, 0.735, 0], r: [0.08, 0.026, 0.036], k: 0.04, cut: true, one: true }, { at: [0.52, 0.535, 0], r: [0.3, 0.02, 0.4], k: 0.05, cut: true, one: true }], paint: [{ at: [0.62, 0.74, 0], r: 0.38, c: o.pale, a: 0.85, one: true }, { at: [0.45, 0.85, 0.2], r: 0.25, c: o.pale, a: 0.5 }, { at: [0.63 * w, 0.735, 0], r: 0.045, c: o.dark, a: 0.95, one: true }, { at: [0.4, 0.52, 0], r: 0.2, c: o.dark, a: 0.5, one: true }] }, Z); set(U, 'skin1', belly.geo);
  const scar = (add: Add, f: Pick<Flesh, 'hit'>, a: V3, e: V3, r: number, st: number) => { const n = cut(9, 4), way = Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return f.hit([a[0] + (e[0] - a[0]) * u, a[1] + (e[1] - a[1]) * u + 0.012 * Math.sin(u * 5), a[2] + (e[2] - a[2]) * u]); }); fix(add, [['skin1', strap(way, v => r * (0.25 + Math.sin(Math.PI * v) ** 0.6), 0.006, SCAR, 0.72)]]); if (fine.q > 1) for (let i = 0; i < st; i++) { const k = Math.min(n - 2, 1 + Math.round((i / Math.max(1, st - 1)) * (n - 3))), h = way[k], b = unit(cross(go(way[k + 1].p, h.p, -1), h.n)); fix(add, [['skin1', cord([go(go(h.p, b, -r * 2.4), h.n, -0.003), go(h.p, h.n, 0.009), go(go(h.p, b, r * 2.4), h.n, -0.003)], [0.0042], [0x5a2a1c], 4, 4)]]); } };
  scar(U, belly, [0.5, 0.98, -0.12], [0.56, 0.76, -0.34], 0.013, 5); if (t === 2) { scar(U, belly, [0.6, 0.86, 0.12], [0.5, 0.68, 0.36], 0.013, 4); }

  // Schultergurt quer über die Brust, vorn und im Rücken ein Eisenring
  const way = (pts: V3[], lift: number) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = cut(24, 9); return Array.from({ length: n + 1 }, (_, i) => { const p = c.getPoint(i / n), h = chest.hit([p.x, p.y, p.z]); return { p: go(h.p, h.n, lift), n: h.n }; }); };
  for (const s of t === 1 ? [-1] : [1, -1]) { const S = (v: V3): V3 => [v[0], v[1], v[2] * s], l = way([S([-0.46, 1.08, 0]), S([-0.2, 1.42, 0.3]), S([0.1, 1.36, 0.33]), S([0.34, 1.2, 0.16]), S([0.42, 1.14, 0])], 0.012), r = way([S([0.42, 1.14, 0]), S([0.38, 1.1, -0.2]), S([0.2, 1.0, -0.42]), S([-0.08, 0.96, -0.55]), S([-0.36, 1.0, -0.36]), S([-0.46, 1.08, 0])], 0.012); fix(C, [['skin1', strap(l, 0.042, 0.016, o.hide)], ...(t === 1 ? [['skin1', strap(r, 0.042, 0.016, o.hide)] as Part] : [])]); for (const q of t === 1 ? [l, r] : [l]) for (let i = 2; i < q.length - 1; i += 3) fix(C, rivet(go(q[i].p, q[i].n, 0.015), q[i].n, 0.014, o.trim)); }
  for (const x of [[0.42, 1.14, 0], [-0.46, 1.08, 0]] as V3[]) { const q = chest.hit(x), n: V3 = [Math.sign(x[0]), 0.3, 0]; fix(C, [['metal', upon(dye(new THREE.TorusGeometry(0.06, 0.016, cut(9, 5), cut(24, 10)).rotateX(Math.PI / 2), o.iron[2]), go(q.p, n, 0.034), n)]]); }

  // Gurt: breites Leder mit zwei Nähten, Nieten und einer Schnalle aus Messing
  const [bx, bz] = BELT(o), y0 = 0.42, y1 = 0.585, L = o.hide, belt: [number, number, number][] = [[-0.05, y0 + 0.01, tone(L, 0.4)], [0.012, y0, tone(L, 0.5)], [0.03, y0 + 0.02, tone(L, 0.75)], [0.032, y0 + 0.035, tone(L, 0.45)], [0.036, y0 + 0.05, L], [0.036, y1 - 0.05, tone(L, 1.1)], [0.032, y1 - 0.035, tone(L, 0.45)], [0.03, y1 - 0.02, tone(L, 0.85)], [0.01, y1, tone(L, 0.55)], [-0.08, y1, tone(L, 0.4)]];
  set(B, 'skin1', turned(belt.map(([r, y, c]): [number, number, number] => [(bx + r) / bx, y, c]), 44).scale(bx, 1, bz)); for (let i = 0; i < 20; i++) { const a = ((i + 0.5) / 20) * Math.PI * 2; if (Math.abs(Math.sin(a / 2)) > 0.3) fix(B, rivet(onBelt(o, a, (y0 + y1) / 2, 0.035), [Math.cos(a), 0, Math.sin(a)], 0.019, i % 2 ? o.trim : o.iron[2])); }
  const plate = turned([[0.09, 0, o.trim], [0.112, 0.004, o.trim], [0.118, 0.016, tone(o.trim, 1.15)], [0.106, 0.03, tone(o.trim, 1.2)], [0.092, 0.024, tone(o.trim, 0.5)], [0.08, 0.026, o.iron[1]], [0.05, 0.036, o.iron[2]], [0.02, 0.04, o.iron[2]], [0.001, 0.041, o.iron[2]]], 28), at: V3 = [bx + 0.026, 0.495, 0]; fix(B, [['metal', upon(plate, at, [1, -0.12, 0])]]); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; fix(B, rivet([at[0] + 0.024, at[1] + Math.sin(a) * 0.066, Math.cos(a) * 0.066], [1, 0, 0], 0.013, o.trim)); }
  for (let i = 0; i < 3; i++) fix(B, [spike([at[0] + 0.03, at[1] + (i ? -0.014 : 0.026), i ? (i - 1.5) * 0.05 : 0], [1, 0, 0], 0.05, 0.013, o.iron)]);

  if (t === 1) apron(B, o); else kilt(B, o);
  if (t === 2) { collar(C, chest, o); // Schädel am Gurt: vorn ein gehörnter, daneben kleinere
    for (const [a, k, h] of [[-0.98, 0.1, true], [0.98, 0.1, false], [-2.3, 0.09, true]] as [number, number, boolean][]) { const p = onBelt(o, a, 0.385, 0.085), d: V3 = [Math.cos(a), -0.12, Math.sin(a)]; fix(B, trophy(h), place(p, d, [0, 1, 0]).multiply(new THREE.Matrix4().makeScale(k, k, k))); fix(B, chain([onBelt(o, a - 0.09, 0.49, 0.045), onBelt(o, a - 0.05, 0.44, 0.06), onBelt(o, a, 0.42, 0.07)], 0.015, o.iron[2])); }
    fix(B, chain([onBelt(o, 0.32, 0.45, 0.05), onBelt(o, 0.55, 0.375, 0.09), onBelt(o, 0.8, 0.4, 0.07), onBelt(o, 1.0, 0.48, 0.05)], 0.02, o.iron[1])); fix(B, chain([onBelt(o, -0.32, 0.45, 0.05), onBelt(o, -0.55, 0.375, 0.09), onBelt(o, -0.8, 0.4, 0.07), onBelt(o, -1.0, 0.48, 0.05)], 0.02, o.iron[1])); }
}
/** Lappen, der am Gurt hängt: von `a - half` bis `a + half`, `l` lang, mit Dicke, Falten und ausgefranstem Saum. */
function flap(o: Look, a: number, half: number, l: number, c: number, out: number, seed: number, flare = 0.09, m: Mat = 'cloth', wave = 0.012, round = 0.22): Part { const n = cut(Math.max(4, half * 22)), q = chance(seed), rag = Array.from({ length: n + 1 }, () => q()); return [m, grid(n, cut(7), (u, v) => { const x = 1 - u * 2, d = a + x * half * (1 - 0.1 * v), low = 0.45 - v * (l * (1 - round * x * x) + (v > 0.95 ? rag[Math.round(u * n)] * 0.022 : 0)); return onBelt(o, d, low, out + flare * v ** 0.8 + wave * v * Math.sin(x * half * 13 + seed)); }, (u, v, p) => { const x = Math.abs(1 - u * 2); return rgb(c, (0.78 + 0.3 * v - 0.3 * soft(0.8, 1, v) - 0.25 * soft(0.88, 1, x)) * (0.94 + 0.2 * mist(p, 15, seed))); })]; }
/** Schlächter: schwere Lederschürze mit Flicken und Naht, hinten Fellstreifen, am Gurt ein Beil. */
function apron(B: Add, o: Look) {
  for (let i = 0; i < 9; i++) { const a = 1.02 + (i / 8) * 4.24; fix(B, [flap(o, a, 0.32, 0.19 + ((i * 5) % 3) * 0.02, i % 2 ? tone(o.hide, 0.8) : o.rag, -0.012 + (i % 2) * 0.014, i + 2, 0.045)]); }
  const l = 0.26, half = 0.68, skin = 0x8c5832, at = (x: number, v: number, up = 0): V3 => onBelt(o, x * half * (1 - 0.1 * v), 0.45 - v * l * (1 - 0.45 * x * x), 0.02 + up + 0.13 * v ** 0.8 + 0.012 * v * Math.sin(x * half * 13 + 5)); fix(B, [flap(o, 0, half, l, skin, 0.02, 5, 0.13, 'cloth', 0.012, 0.45)]);
  // Saum, Flicken und dunkle Fettflecken
  const n = cut(26, 9), nx = (x: number): V3 => unit([Math.cos(x * half), 0.2, Math.sin(x * half)]), hem = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, [x, v] = u < 0.22 ? [-0.96, 0.05 + (u / 0.22) * 0.8] : u > 0.78 ? [0.96, 0.05 + ((1 - u) / 0.22) * 0.8] : [((u - 0.22) / 0.56) * 1.86 - 0.93, 0.93]; return { p: at(x, v, 0.004), n: nx(x) }; }); fix(B, [['skin1', strap(hem, 0.016, 0.009, tone(skin, 0.6))]]);
  for (const [x, v, w, h] of [[-0.42, 0.55, 0.16, 0.22], [0.5, 0.36, 0.14, 0.17]] as const) { fix(B, [['skin1', grid(4, 4, (u, k) => at(x + w * (u * 2 - 1), v + h * (k * 2 - 1), 0.006 + 0.004 * Math.sin(Math.PI * u) * Math.sin(Math.PI * k)), (_, __, p) => rgb(blend(skin, 0x4a2a18, 0.55), 1 + 0.2 * mist(p, 30)))]]); if (fine.q > 1) for (let i = 0; i < 10; i++) { const e = i / 10 * 4, k = e % 1 * 2 - 1, d = [[k, -1], [1, k], [-k, 1], [-1, -k]][Math.floor(e)], P = (g: number, up: number) => at(x + w * d[0] * g, v + h * d[1] * g, up); fix(B, [['skin1', cord([P(0.86, 0.004), P(1, 0.016), P(1.14, 0.004)], [0.0048], [0xd8b888], 4, 3)]]); } }
  // Beil am Gurt, auf der Seite ohne Keule
  const M = place(onBelt(o, -1.82, 0.345, 0.085), [-0.12, -1, 0], [Math.sin(1.82), 0, -Math.cos(1.82) * 0.4]).scale(new THREE.Vector3(1.4, 1.4, 1.3)), blade = (x: number, y: number, z: number): V3 => [x, y, z], f = (u: number, v: number): V3 => { const a = u * Math.PI * 2, sq = (k: number) => Math.sign(k) * Math.abs(k) ** 0.35, x = 0.09 + sq(Math.cos(a)) * 0.1, y = -0.02 - sq(Math.sin(a)) * 0.075, e = soft(-0.02, -0.095, y); return blade(x + 0.012 * e * Math.sin(x * 40), y, (v * 2 - 1) * 0.011 * (1 - 0.92 * e)); };
  const steel = (_: number, v: number, p: V3): V3 => rgb(blend(0xc8ccd8, 0x7a5a44, 0.55 * soft(0, 0.8, mist(p, 24))), p[1] < -0.07 ? 1.25 : 0.85); const face = (s: number) => grid(cut(20, 8), 1, (u, v) => { const p = f(s > 0 ? u : 1 - u, s > 0 ? 1 : 0); return v ? [0.09, -0.02, p[2] < 0 ? -0.011 : 0.011] : p; }, steel, true), flat = (g: THREE.BufferGeometry) => { const A = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < A.count; i++) U.setXY(i, A.getX(i) * 5, A.getY(i) * 5); return g; };
  fix(B, [['metal', grid(cut(20, 8), 1, f, steel, true)], ['metal', flat(face(1))], ['metal', flat(face(-1))], ['skin1', cord([[-0.14, 0.03, 0], [-0.1, 0.028, 0], [-0.04, 0.032, 0], [0.01, 0.03, 0]], [0.02, 0.017, 0.019, 0.016], [0x4a2c18, 0x7a4c2a], 8, 5)]], M); fix(B, [['skin1', cord([-0.13, -0.07, 0, 0.07, 0.13].map((d, i) => onBelt(o, -1.77 + d, 0.5, [0.03, 0.09, 0.118, 0.09, 0.03][i])), [0.017], [0x3a2214, 0x5a3622, 0x3a2214], 7, 8)]]);
}
/** Kriegsherr: rotes Lendentuch, Fell und darüber Eisenplatten, die an Riemen hängen. */
function kilt(B: Add, o: Look) {
  for (let i = 0; i < some(34); i++) { const a = 0.75 + (i / (some(34) - 1)) * 4.78; tuft(B, onBelt(o, a, 0.43, -0.01), [Math.cos(a) * 0.45, -1, Math.sin(a) * 0.45], 0.19 + (i % 3) * 0.02, 0.05 / [0.45, 0.7, 1, 1.15][fine.q], i % 2 ? FUR : FUR2, i); }
  fix(B, [flap(o, 0, 0.34, 0.33, o.rag, 0.02, 3, 0.12, 'cloth', 0.02, 0.45), flap(o, 0, 0.13, 0.22, tone(o.rag, 1.6), 0.036, 3, 0.12, 'cloth', 0.02)]);
  for (const a of [0.68, 1.22, 1.76, 2.3, 2.84, -0.68, -1.22, -1.76, -2.3, -2.84]) { const l = Math.abs(a) < 1 ? 0.21 : 0.17, h = 0.215, P = (x: number, v: number, up: number): V3 => onBelt(o, a + x * h, 0.44 - v * l * (1 - 0.25 * x * x), 0.022 + up + 0.05 * v), arch = (x: number) => 0.02 * (1 - x * x), c = o.iron;
    fix(B, [['metal', grid(cut(9, 4), 4, (u, v) => { const x = u * 2 - 1, e = [0, 0.08, 0.5, 0.92, 1][Math.round(v * 4)]; return P(x, e, arch(x) + (v === 0 || v === 1 ? -0.012 : 0)); }, (u, v, p) => rgb(blend(c[1], 0x7a4a30, 0.4 * soft(0.1, 0.8, mist(p, 12, 3))), (v < 0.1 || v > 0.9 || u < 0.05 || u > 0.95 ? 0.55 : 0.95) + 0.12 * mist(p, 20)))]]);
    const d: V3 = [Math.cos(a), 0.1, Math.sin(a)]; fix(B, [...rivet(P(-0.6, 0.2, arch(0.6)), d, 0.014, o.trim), ...rivet(P(0.6, 0.2, arch(0.6)), d, 0.014, o.trim), spike(P(0, 0.6, 0.018), d, 0.055, 0.02, STEEL)]); }
}
const FUR = [0x2a1c16, 0x5a4030, 0x9a7c5c], FUR2 = [0x201612, 0x443024, 0x7a5e46];
/** Fellbüschel: breit am Ansatz, spitz am Ende, leicht gebogen. */
function tuft(add: Add, p: V3, d: V3, l: number, w: number, c: number[], seed: number) { const q = chance(seed + 11), D = unit(d), j: V3 = [(q() - 0.5) * 0.9, (q() - 0.5) * 0.5, (q() - 0.5) * 0.9], k = 0.7 + q() * 0.7; set(add, 'skin1', tube([go(p, D, -0.02), go(go(p, D, l * k * 0.5), j, l * 0.12), go(go(p, D, l * k), [j[0], j[1] - 0.45, j[2]], l * 0.35)], [w, w * 0.85, w * 0.06], cut(5), c, [1], 0.6, [2, 2, 3, 5][fine.q])); }
/** Pelzkragen: liegt auf den Schultern und im Nacken, vorn offen, damit Kinn und Hauer frei bleiben. */
function collar(C: Add, chest: Pick<Flesh, 'hit'>, o: Look) {
  const thin = 1 / [0.45, 0.7, 1, 1.15][fine.q]; for (let row = 0; row < 5; row++) { const n = some(34 - row * 4); for (let i = 0; i < n; i++) { const a = 0.62 + ((i + (row % 2) * 0.5) / n) * (Math.PI * 2 - 1.24), far = 0.37 - row * 0.06, h = chest.hit([Math.cos(a) * far * 0.95 - 0.05, 1.34 + row * 0.03, Math.sin(a) * far * 1.25]), out: V3 = [Math.cos(a), 0, Math.sin(a)]; tuft(C, go(h.p, h.n, 0.004 + row * 0.01), unit(go(go(h.n, out, 1.1), [0, -1, 0], 0.7 - row * 0.12)), 0.15 - row * 0.008, 0.036 * thin, (i * 5 + row) % 7 > 2 ? FUR : FUR2, i * 7 + row); } }
  for (const s of [1, -1]) { const h = chest.hit([0.28, 1.27, 0.27 * s]); fix(C, [['metal', upon(turned([[0.04, 0, o.trim], [0.052, 0.008, o.trim], [0.048, 0.022, o.trim], [0.02, 0.032, tone(o.trim, 1.2)], [0.001, 0.034, o.trim]], 16), go(h.p, h.n, 0.03), h.n)]]); }
}

// ---------- Glieder ----------
/** Bein: kurze, dicke Säule. Gelenke und Längen sind dieselben wie bei `Build.leg`. */
function leg(b: Build, name: string, s: number, phase: number, t: 1 | 2, o: Look) {
  const x = 0, y = 0.5, z = 0.28 * s, r = 0.19, l = (y - r * 0.6) * 0.545, w = 0.8 + o.limb * 0.2, up = b.part(name, [x, y, z], ''), low = b.part(name + 'k', [x, y - l, z], name), f = b.part(name + 'f', [x, y - 2 * l, z], name + 'k'), Y = y - 2 * l; b.legs.push({ name, x, y, z, r, phase, bend: 1 });
  set(up, 'skin1', cord([[x - 0.02, y + 0.06, z * 0.92], [x, y - 0.02, z], [x + 0.012, y - l * 0.6, z], [x + 0.006, y - l * 1.15, z]], [0.1, 0.18, 0.172, 0.145, 0.12].map(q => q * w), [o.skin, o.skin, blend(o.skin, o.dark, 0.3)], 20, 12));
  set(low, 'skin1', cord([[x + 0.006, y - l * 0.76, z], [x + 0.014, y - l, z], [x - 0.012, y - l * 1.5, z], [x, y - l * 2.12, z]], [0.11, 0.15, 0.148, 0.13, 0.12].map(q => q * w), [blend(o.skin, o.dark, 0.3), blend(o.skin, o.dark, 0.55)], 20, 12));
  const skin = blend(o.skin, o.dark, 0.5); set(f, 'skin1', flesh({ seg: seg(14, 20), skin, rough: 0.012, blobs: [{ at: [0, 0.1, 0], r: [0.8, 0.56, 0.74], one: true }, { at: [0.6, -0.14, 0], r: [0.7, 0.36, 0.86], k: 0.3, one: true }, { at: [-0.45, -0.14, 0], r: [0.42, 0.36, 0.56], k: 0.2, one: true }], paint: [{ at: [0.3, -0.55, 0], r: 0.8, c: 0x4a2c1c, a: 0.7, one: true }] }).geo, [x + 0.05, Y - 0.012, z], O, 0.158 * w);
  for (const q of [-1, -0.33, 0.33, 1]) { const d = q * 0.105 * w, big = q === -s, k = (big ? 0.05 : 0.038) * w, X = x + (big ? 0.012 : -0.02 * Math.abs(q) ** 2); fix(f, [['skin1', cord([[X + 0.1, Y - 0.024, z + d * 0.95], [X + 0.185, Y - 0.028, z + d * 1.06], [X + 0.232, Y - 0.04, z + d * 1.08], [X + 0.256, Y - 0.046, z + d * 1.08]], [k * 0.8, k, k * 0.95, 0.004], [skin, blend(o.skin, o.dark, 0.3), blend(o.skin, o.red, 0.35)], 10, 8)], ['skin', cord([[X + 0.215, Y - 0.018, z + d * 1.07], [X + 0.25, Y - 0.024, z + d * 1.09], [X + 0.272, Y - 0.05, z + d * 1.09]], [k * 0.6, k * 0.66, k * 0.25], NAIL, 7, 4, 0.7)]]); }
  // Wickel aus Leder, beim Kriegsherrn Beinschienen
  const wrap = (q: number, h: number, g: number, c: number, m: Mat = 'skin1', trim = c) => fix(low, [[m, turned([[g * 0.8, -h, tone(c, 0.4)], [g * 1.02, -h, tone(trim, 0.7)], [g * 1.06, -h * 0.8, trim], [g * 1.05, h * 0.8, trim], [g, h, tone(trim, 0.7)], [g * 0.8, h, tone(c, 0.4)]], 22).translate(x - 0.008, y - l * q, z)]]);
  if (t === 1) for (let i = 0; i < 4; i++) wrap(1.38 + i * 0.17, 0.021, (0.151 - i * 0.004) * w, i % 2 ? o.rag : tone(o.hide, 1.05));
  else { const c = o.iron; fix(low, [['metal', turned([[0.12, -0.082, c[0]], [0.158, -0.082, o.trim], [0.165, -0.07, o.trim], [0.158, -0.058, tone(c[1], 0.6)], [0.162, 0, c[1]], [0.166, 0.04, c[1]], [0.172, 0.05, o.trim], [0.176, 0.066, o.trim], [0.12, 0.066, c[0]]].map(([a, h, k]): [number, number, number] => [a * w, h, k]), 26, 1, 0.012).translate(x - 0.006, y - l * 1.52, z)], spike([x + 0.155 * w, y - l * 1.36, z], [1, 0.25, 0], 0.075, 0.026, STEEL)]); for (const a of [-0.8, 0.8, 2.4, -2.4]) fix(low, rivet([x + Math.cos(a) * 0.16 * w, y - l * 1.6, z + Math.sin(a) * 0.16 * w], [Math.cos(a), 0, Math.sin(a)], 0.015, o.trim)); }
}
/** Lage der Faust: Der Unterarm kommt von hinten oben, der Stiel liegt quer dazu und zeigt nach vorn oben, die Keule leicht nach aussen. */
const FIST: V3 = [0.17, 0.575, 0.745], GRIP = place(FIST, [0.62, -0.77, 0.02], [0.77, 0.62, 0.17]);
/** Arm für die rechte Seite gebaut, die linke wird gespiegelt. */
function arm(b: Build, t: 1 | 2, o: Look) {
  const w = o.limb, l: Part[] = [], K = 0.96 + (w - 1) * 0.8, raw = cord([[-0.03, 1.13, 0.34], [-0.01, 1.16, 0.46], [-0.01, 1.09, 0.6], [-0.04, 0.95, 0.695], [-0.05, 0.83, 0.74], [0.0, 0.74, 0.755], [0.075, 0.665, 0.75], go(FIST, [-0.62, 0.77, 0], 0.05)], [0.1, 0.175, 0.205, 0.196, 0.172, 0.15, 0.142, 0.155, 0.166, 0.152, 0.122, 0.09].map(q => q * w), [o.skin, o.skin, o.skin, blend(o.skin, o.dark, 0.2), blend(o.skin, o.dark, 0.45)], 22, 30);
  const crook = (p: V3) => (Math.exp(-(((p[1] - 0.83) / 0.05) ** 2)) + 0.5 * soft(0.66, 0.62, p[1])) * DEEP(), fold = (p: V3) => rolls(p[1] * 38 + p[0] * 14); l.push(['skin1', swell(raw, p => 0.014 * crook(p) * (fold(p) - 0.7), p => 1 - 0.4 * crook(p) * (1 - fold(p)))]);
  // Faust: x zeigt vom Unterarm weg, y den Stiel entlang. Die Finger schliessen sich rundherum
  const fist: Part[] = [], skin = blend(o.skin, o.dark, 0.42), Y = [-0.088, -0.03, 0.028, 0.084]; const lump = (at: V3, r: V3, k: number): Blob => ({ at, r, k, one: true });
  fist.push(['skin1', form({ from: [-0.06, 0, 0.045], far: 0.3, seg: seg(20, 24), skin, rough: 0.012, blobs: [lump([-0.095, 0, 0.012], [0.085, 0.112, 0.085], 0.04), lump([-0.01, 0, 0.078], [0.1, 0.118, 0.048], 0.05), lump([-0.065, 0.075, -0.045], [0.07, 0.06, 0.05], 0.04), ...Y.map(y => lump([0.06, y, 0.082], [0.034, 0.028, 0.03], 0.02))], paint: Y.map((y): Stain => ({ at: [0.07, y, 0.11], r: 0.03, c: o.red, a: 0.5, one: true })) }, 7).geo]);
  Y.forEach((y, i) => { const q = 0.081, a = [80, 45, 5, -40, -85, -125].map(d => { const e = (d / 180) * Math.PI; return [Math.cos(e) * q, y, Math.sin(e) * q] as V3; }), r = [0.029, 0.031, 0.031, 0.028][i]; fist.push(['skin1', cord(a, [r, r * 1.1, r * 0.96, r * 1.06, r * 0.92, r * 0.6], [skin, blend(skin, o.red, 0.2), blend(o.skin, o.dark, 0.25)], 9, 11)]); });
  fist.push(['skin1', cord([[-0.075, 0.085, -0.05], [-0.02, 0.118, -0.086], [0.04, 0.118, -0.098], [0.092, 0.095, -0.075]], [0.042, 0.038, 0.036, 0.02], [skin, blend(o.skin, o.dark, 0.25)], 10, 9)], ['skin', cord([[0.055, 0.118, -0.122], [0.085, 0.105, -0.112], [0.108, 0.09, -0.092]], [0.02, 0.022, 0.008], NAIL, 6, 4, 0.6)]);
  const HOLD = GRIP.clone().multiply(new THREE.Matrix4().makeScale(K, K, K));
  for (const s of [1, -1]) {
    const add = b.part(s > 0 ? 'armR' : 'armL', [0, 1.14, s * 0.6], 'chest'), put = (p: Part[], m?: THREE.Matrix4) => fix(add, p, m, s < 0); put(l); put(fist, HOLD);
    if (s > 0) put(club(t, o), HOLD); else if (t === 1) put(hook(), HOLD); else { put([['skin1', cord([[0, -0.118, 0], [0, -0.1, 0], [0, 0, 0], [0, 0.1, 0], [0, 0.118, 0]], [0.004, 0.066, 0.07, 0.066, 0.004], [skin], 9, 8)], ['metal', cord([[0.074, -0.12, 0.086], [0.096, -0.06, 0.09], [0.098, 0.06, 0.09], [0.076, 0.116, 0.086]], [0.026], [o.iron[1], o.iron[2], o.iron[1]], 9, 10)], ...Y.map(y => spike([0.108, y, 0.096], [1, 0, 0.3], 0.085, 0.025, STEEL))], HOLD); }
    // Armschutz: Leder mit Nieten, beim Kriegsherrn Eisen mit Dornen. Beim Schlächter liegt links eine Kette um den Unterarm
    const A = place([0.055, 0.685, 0.752], [0.77, 0.62, 0], [-0.62, 0.77, 0]), g = 0.172 * w, c = o.iron, iron = t === 2;
    put([[iron ? 'metal' : 'skin1', turned([[0.7, -0.085, iron ? c[0] : tone(o.hide, 0.4)], [0.86, -0.088, o.trim], [0.93, -0.072, iron ? o.trim : tone(o.hide, 0.7)], [0.92, -0.055, iron ? tone(c[1], 0.6) : o.hide], [1.0, 0, iron ? c[1] : tone(o.hide, 1.15)], [1.05, 0.05, iron ? c[1] : o.hide], [1.09, 0.062, iron ? o.trim : tone(o.hide, 0.7)], [1.1, 0.08, iron ? o.trim : tone(o.hide, 0.6)], [0.8, 0.085, iron ? c[0] : tone(o.hide, 0.4)]].map(([r, h, k]): [number, number, number] => [r * g, h, k]), 26, 1, 0.01)]], A);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3, d: V3 = [Math.cos(a), 0, Math.sin(a)], p: V3 = [d[0] * g, 0, d[2] * g]; if (iron && d[2] > -0.35 && i % 2 === 0) put([spike(p, d, 0.075, 0.026, STEEL)], A); else put(rivet(p, d, 0.016, o.trim), A); }
    if (t === 2 || s < 0) pauldron(put, t, o); else { // nur ein Riemen um den nackten Oberarm
      put([['skin1', upon(turned([[0.15, -0.03, 0x2a1810], [0.2, -0.03, tone(o.hide, 0.7)], [0.207, 0, o.hide], [0.2, 0.03, tone(o.hide, 0.7)], [0.15, 0.03, 0x2a1810]], 24), [-0.038, 0.955, 0.69], [0.03, 1, -0.6])]]); }
  }
}
/** Schulterplatte: gehämmerte Kuppel mit Rand und Dornen, darunter eine Lasche. */
function pauldron(put: (p: Part[], m?: THREE.Matrix4) => void, t: 1 | 2, o: Look) {
  const c = o.iron, k = t === 1 ? 1 : 1.12, M = place([-0.01, 1.165, 0.575], [1, 0, 0], [0, 0.78, 0.62]).multiply(new THREE.Matrix4().makeScale(k, k, k)), prof = (r: number, h: number, y: number): [number, number, number][] => [[r * 0.6, y + 0.01, c[0]], [r * 0.97, y - 0.03, c[0]], [r * 1.05, y - 0.02, o.trim], [r * 1.06, y, tone(o.trim, 1.1)], [r * 1.02, y + 0.018, o.trim], [r * 0.99, y + 0.022, tone(c[1], 0.45)], [r * 0.96, y + 0.04, c[1]], [r * 0.87, y + h * 0.5, c[1]], [r * 0.7, y + h * 0.75, c[1]], [r * 0.45, y + h * 0.93, c[2]], [r * 0.2, y + h, c[2]], [0.001, y + h * 1.01, c[2]]];
  put([['metal', turned(prof(0.262, 0.2, 0.0), 34, 1, 0.022)]], M);
  const L = place([-0.025, t === 1 ? 1.03 : 0.99, t === 1 ? 0.645 : 0.665], [1, 0, 0], [0, 0.88, -0.35]).multiply(new THREE.Matrix4().makeScale(k, k, k)); put([['metal', turned([[0.18, -0.06, c[0]], [0.24, -0.068, c[0]], [0.25, -0.058, o.trim], [0.246, -0.045, o.trim], [0.238, -0.038, tone(c[1], 0.45)], [0.23, 0, tone(c[1], 0.85)], [0.215, 0.06, tone(c[1], 0.6)], [0.17, 0.08, c[0]]], 32, 1, 0.012)]], L);
  const out = (a: number, e: number): { p: V3; n: V3 } => { const r = 0.262 * Math.cos(e) ** 0.8; return { p: [Math.cos(a) * r, 0.02 + 0.18 * Math.sin(e), Math.sin(a) * r], n: unit([Math.cos(a) * Math.cos(e), Math.sin(e) * 1.2, Math.sin(a) * Math.cos(e)]) }; };
  const S: [number, number][] = t === 1 ? [[0.35, 0.62], [1.57, 0.75], [2.8, 0.62]] : [[0, 0.6], [Math.PI, 0.6], [0.8, 0.68], [2.34, 0.68], [0, 1.52]]; for (const [a, e] of S) { const q = out(a, e), big = t === 2 && e > 1; put([spike(q.p, q.n, (t === 1 ? 0.17 : 0.15) + (big ? 0.08 : 0), big ? 0.05 : 0.042, t === 1 ? BONE : STEEL, t === 1 ? 'skin' : 'metal'), ['metal', upon(turned([[0.05, -0.012, c[0]], [0.066, 0, o.trim], [0.06, 0.014, o.trim], [0.044, 0.018, c[0]]], 14), go(q.p, q.n, -0.002), q.n)]], M); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.13, q = out(a, 0.2); put(rivet(q.p, q.n, 0.014, o.trim), M); }
}
/** Keule, den Stiel entlang gebaut. Nullpunkt ist die Faust. */
function club(t: 1 | 2, o: Look): Part[] {
  const l: Part[] = [], big = t === 2, k = big ? 1.2 : 1, L = big ? 1.12 : 1.02, c = o.iron, r = (y: number) => 0.042 + (0.128 * k - 0.0) * soft(0.16, L * 0.86, y) - 0.05 * k * soft(L * 0.9, L, y);
  // Ein Baumstamm mit Rinde und Astknoten
  const bark = (a: number, y: number) => 0.007 * soft(0.12, 0.3, y) * (Math.abs(Math.sin(a * 5 + 0.7 * Math.sin(y * 13) + Math.sin(a * 2))) ** 0.6 * 1.6 - 1) + 0.022 * k * Math.exp(-(((y - L * 0.52) / 0.05) ** 2) - ((Math.cos(a - 0.9) - 1) * 5) ** 2), rows = [-0.24, -0.2, -0.1, 0, 0.1, ...Array.from({ length: cut(16, 6) }, (_, i, n = cut(16, 6)) => 0.16 + (i / (n - 1)) * (L - 0.16))];
  l.push(['skin1', grid(cut(30, 8), 1, (u, y) => { const a = u * Math.PI * 2, q = r(y) + bark(a, y); return [Math.cos(a) * q, y, -Math.sin(a) * q]; }, (u, y, p) => rgb(blend(0x7a4a2a, 0xb07a48, soft(0.1, 0.6, y) * 0.8), 0.66 + 26 * bark(u * Math.PI * 2, y) + 0.14 * mist(p, 12)), true, rows)]);
  const cap = (y: number, h: number, d: number): Part => { const q = r(y) + d; return ['metal', turned([[q * 0.8, y - h, c[0]], [q, y - h, c[1]], [q * 1.06, y - h * 0.8, c[2]], [q * 1.05, y - h * 0.5, c[1]], [q * 1.05, y + h * 0.5, c[1]], [q * 1.07, y + h * 0.8, c[2]], [q * 1.01, y + h, c[1]], [q * 0.8, y + h, c[0]]], 26, 1, 0.012)]; };
  // Oberes Ende: beim Schlächter gespaltenes Holz unter einem Reifen, beim Kriegsherrn eine Eisenhaube mit Dorn
  if (big) l.push(['metal', turned([[0.8, L - 0.1, c[0]], [1.12, L - 0.1, c[1]], [1.16, L - 0.085, c[2]], [1.12, L - 0.06, c[1]], [1.06, L - 0.01, c[1]], [0.85, L + 0.045, c[1]], [0.5, L + 0.075, c[2]], [0.01, L + 0.085, c[2]]].map(([a, y, q]): [number, number, number] => [a * r(L * 0.9), y, q]), 26, 1, 0.014)], spike([0, L + 0.07, 0], [0, 1, 0], 0.24, 0.06)); else l.push(['skin1', turned([[1, L - 0.002, 0xa8744a], [0.8, L + 0.012, 0xd8a878], [0.55, L + 0.014, 0xa87850], [0.3, L + 0.012, 0xd0a070], [0.01, L + 0.012, 0x9a6a44]].map(([a, y, q]): [number, number, number] => [a * r(L), y, q]), 20)]);
  const bands = big ? [L * 0.46, L * 0.68] : [L * 0.54, L * 0.88]; for (const y of bands) { l.push(cap(y, 0.034 * k, 0.008)); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, d: V3 = [Math.cos(a), 0, Math.sin(a)]; l.push(...rivet([d[0] * (r(y) + 0.008) * 1.05, y, d[2] * (r(y) + 0.008) * 1.05], d, 0.015 * k, o.trim)); } }
  const ringOf = (y: number, n: number, turn: number, len: number, wide: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + turn, d: V3 = [Math.cos(a), 0.12, Math.sin(a)]; l.push(spike([d[0] * r(y), y, d[2] * r(y)], d, len, wide)); } }; if (big) { ringOf(L * 0.57, 6, 0.2, 0.12, 0.032); ringOf(L * 0.78, 7, 0.6, 0.15, 0.038); ringOf(L * 0.92, 6, 0.1, 0.13, 0.036); } else { ringOf(L * 0.66, 5, 0.3, 0.105, 0.028); ringOf(L * 0.78, 6, 0.8, 0.12, 0.03); }
  // Griff: umwickelt, am Ende ein Knauf mit Ring
  for (let i = 0; i < cut(7, 3); i++) { const y = 0.13 + (i / cut(7, 3)) * 0.13; l.push(['skin1', turned([[r(y) * 0.9, y - 0.012, 0x2a1810], [r(y) + 0.009, y - 0.006, 0x5a3622], [r(y) + 0.01, y + 0.006, 0x6a4028], [r(y) * 0.9, y + 0.014, 0x2a1810]], 14)]); } for (const y of [-0.135, -0.16, -0.185]) l.push(['skin1', turned([[0.036, y - 0.012, 0x2a1810], [0.052, y, 0x6a4028], [0.036, y + 0.012, 0x2a1810]], 14)]);
  l.push(['metal', turned([[0.001, -0.285, c[1]], [0.035, -0.28, c[1]], [0.062, -0.255, c[2]], [0.064, -0.235, c[1]], [0.05, -0.21, c[1]], [0.03, -0.205, c[0]]], 16)]);
  if (big) l.push(...chain(Array.from({ length: 17 }, (_, i): V3 => { const u = i / 16, y = L * 0.2 + u * L * 0.2, a = u * Math.PI * 2.8, q = r(y) + 0.018; return [Math.cos(a) * q, y, Math.sin(a) * q]; }), 0.029, c[2]));
  return l;
}
/** Fleischhaken: Der Quergriff liegt in der Faust, der Stahl tritt zwischen den Fingern aus und krümmt sich nach vorn oben. */
function hook(): Part[] { return [['skin1', cord([[0, -0.17, 0], [0, -0.1, 0], [0, 0.1, 0], [0, 0.17, 0]], [0.034, 0.05, 0.05, 0.034], [0x4a2c18, 0x7a4c2a, 0x4a2c18], 12, 6)], ['metal', cord([[0.02, 0, 0], [0.14, 0, 0], [0.26, -0.03, 0], [0.38, -0.02, 0], [0.46, 0.07, 0], [0.44, 0.19, 0], [0.35, 0.25, 0], [0.26, 0.22, 0], [0.235, 0.15, 0]], [0.026, 0.026, 0.026, 0.028, 0.029, 0.027, 0.022, 0.014, 0.002], [0x6a7080, 0x8a90a2, 0xb4bac8, 0xe8ecf4], 11, 30)], ...[-0.16, 0.16].map((y): Part => ['metal', turned([[0.02, y - 0.02, 0x4a4e5c], [0.046, y - 0.012, 0x9aa0b0], [0.046, y + 0.012, 0x9aa0b0], [0.02, y + 0.02, 0x4a4e5c]], 12)])]; }

function draw(t0: Tier): Draw {
  const t = t0 === 1 ? 1 : 2, b = new Build(), o = LOOK[t]; torso(b, t, o); head(b, t, o); arm(b, t, o); leg(b, 'legR', 1, 0, t, o); leg(b, 'legL', -1, Math.PI, t, o);
  return { b, h: [1.8, 1.92][t - 1], hipY: 0.52, gait: G({ reach: 0.31, stand: 0.64, lift: 0.13, bob: 0.035, lean: 0.07, roll: 0.13, sway: 0.08, twist: 0.17 }) };
}
/** Der neue Oger in zwei Fassungen. */
export const OGER: Entwurf = { names: ['Schlächter', 'Kriegsherr'], from: [10, 14], grown: [1, 1.14], model: models('ogre', draw) };
