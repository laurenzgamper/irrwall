// Grundriss einer ganzen Stadt rund um die Baufelder: Hügel, Strassennetz, Parzellen für die Häuser, Bahnlinie.
// Rein rechnerisch und ohne Three.js, damit Gelände, Bodenfarbe und Häuser denselben Plan benutzen.
import { bend } from '../../shared/maps.ts';
import { rnd } from './paint.ts';

export type P2 = readonly [x: number, z: number];
export interface Lot { x: number; z: number; ry: number; big: boolean; u: number }
export interface Spot { x: number; z: number; r: number; h: number; what: string }
export interface City { rise: (x: number, z: number) => number; road: (x: number, z: number) => number; lots: Lot[]; spots: Spot[]; roads: P2[][]; rail: number }

/** Sucht den Abstand zum nächsten von vielen Punkten. Die Punkte liegen in Kacheln, darum bleibt es schnell. Weiter weg als `far` zählt nicht. */
export function finder(points: P2[], far = 3) {
  const m = new Map<number, P2[]>(), key = (a: number, b: number) => a * 4096 + b; for (const p of points) { const k = key(Math.floor(p[0] / far), Math.floor(p[1] / far)); (m.get(k) ?? (m.set(k, []), m.get(k)!)).push(p); }
  return (x: number, z: number) => { const a = Math.floor(x / far), b = Math.floor(z / far); let d = far * far; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of m.get(key(a + i, b + j)) ?? []) { const q = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (q < d) d = q; } return Math.sqrt(d); };
}
/** Eine Linie als dichte Punktfolge, höchstens `step` auseinander. */
export const dense = (l: P2[], step = 0.4): P2[] => { const s = bend(l as [number, number][], 8), out: P2[] = []; for (let i = 1; i < s.length; i++) { const [a, b] = [s[i - 1], s[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } out.push(s[s.length - 1]); return out; };

/** `gates` sind die Tore als Seite und Höhe im Bild, `brook` der Abstand zum nächsten Bach. */
export function city(hx: number, hz: number, gates: { side: number; z: number }[], brook: (x: number, z: number) => number, landmarks: Spot[]): City {
  const r = rnd(97), rail = -hz - 2.5, L = -hx, R = hx;
  // Eschenberg im Süden, dann Wolfensberg, Brühlberg, Goldenberg und Lindberg, Etzberg, ein Ausläufer des Eschenbergs, zuletzt zwei Kuppen am Rand
  const hills = [[-6, hz + 16, 22, 8.5, 4.2], [L - 23, -9, 12, 5.2, 3.2], [L - 22, 6, 11.5, 5, 3.4], [-16, -hz - 16.5, 14, 8.6, 3.6], [13, -hz - 16.5, 18, 9, 4.6], [R + 25, 5.5, 10, 6, 2.6], [R + 21, 14.5, 13, 8.5, 4.4], [L - 25, -hz - 15, 14, 8, 3.2], [R + 27, -hz - 17, 15, 7, 3]];
  const rise = (x: number, z: number) => { let h = 0; for (const [a, b, rx, rz, t] of hills) { const d = ((x - a) / rx) ** 2 + ((z - b) / rz) ** 2; if (d < 1) h += t * (1 - d) ** 1.6; } return h; };
  // Ausfallstrassen aus jedem Tor, Querstrassen dazwischen, Strassen hinter dem Bahnhof
  const lines: P2[][] = gates.map(({ side, z }) => [[side * (hx + 2.2), z], [side * (hx + 8), z + 0.5], [side * (hx + 16), z - 0.7], [side * (hx + 24), z + 0.4], [side * (hx + 33), z - 0.5], [side * (hx + 41), z]]);
  for (const s of [-1, 1]) {
    for (const [u, a, b] of [[9.2, -34, 20.5], [16.2, -34, 20.5], [23.5, -36, 20.5], [31, -30, 20.5]]) lines.push([[s * (hx + u), a], [s * (hx + u + 0.8), a * 0.5], [s * (hx + u - 0.4), 0], [s * (hx + u + 0.5), b * 0.6], [s * (hx + u), b]]);
    for (const z of [-hz + 14, -hz - 2.4, -hz - 7.6]) if (s < 0 || z < -hz) lines.push([[s * (hx + 2.4), z], [s * (hx + 12), z - 0.6], [s * (hx + 22), z + 0.5], [s * (hx + 32), z - 0.4], [s * (hx + 41), z]]);
  }
  lines.push([[R + 2.4, 8], [R + 11, 8.5], [R + 22, 7.4], [R + 31, 8], [R + 41, 7.6]], [[L - 2, -hz - 7.6], [-18, -hz - 7.2], [-4, -hz - 7.9], [14, -hz - 7.3], [R + 2, -hz - 7.6]], [[L - 2, -hz - 11.6], [-20, -hz - 11.2], [-6, -hz - 11.8]], ...[-29, -20.5, -13.5, 2.5, 14.5, 25.5, 32].map((x): P2[] => [[x, -hz - 3.4], [x + 0.4, -hz - 7.5], [x - 0.3, -hz - 12.5]]));
  const roads = lines.map(l => dense(l).filter(([x, z]) => rise(x, z) < 1.5 && brook(x, z) > 0.2 && !landmarks.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 0.2))), all = roads.flat(), road = finder(all), lots: Lot[] = [];
  // Parzellen beidseits der Strassen, dahinter eine zweite Reihe
  const taken = new Map<string, Lot[]>(), at = (x: number, z: number) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`, clash = (x: number, z: number, d: number) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of taken.get(at(x + i * 3, z + j * 3)) ?? []) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (d + (q.big ? 0.42 : 0)) ** 2) return true; return false; };
  const free = (x: number, z: number, big: boolean) => {
    if (z > hz - 0.6 || z < -hz - 18 || Math.abs(x) > hx + 37) return false; const inside = Math.abs(x) < hx + 1.5 && z > -hz - 3.5; if (inside || Math.abs(z - rail) < 1.7 && Math.abs(x) < hx + 40) return false;
    if (gates.some(g => x * g.side > 0 && Math.abs(z - g.z) < 2.4 && Math.abs(x) < hx + 4) || landmarks.some(p => Math.hypot(p.x - x, p.z - z) < p.r + (big ? 1.1 : 0.75))) return false;
    return rise(x, z) < 1.05 && brook(x, z) > (big ? 2.5 : 2.0) && road(x, z) > (big ? 1.55 : 1.22) && !clash(x, z, big ? 1.75 : 1.2);
  };
  for (const row of [0, 1]) for (const l of roads) for (const side of [-1, 1]) {
    let next = 0.4 + r(), run = 0; for (let i = 1; i < l.length; i++) {
      const [ax, az] = l[i - 1], [bx, bz] = l[i], d = Math.hypot(bx - ax, bz - az); if (d > 1.5) continue; run += d; if (run < next) continue;
      const big = r() < 0.16, off = (big ? 1.72 : 1.38) + row * 1.72 + r() * 0.12, nx = (-(bz - az) / d) * side, nz = ((bx - ax) / d) * side, x = bx + nx * off, z = bz + nz * off; if (!free(x, z, big)) continue;
      const lot = { x, z, ry: Math.atan2(-nx, -nz) + (r() - 0.5) * 0.14, big, u: r() }; lots.push(lot); const k = at(x, z); (taken.get(k) ?? (taken.set(k, []), taken.get(k)!)).push(lot); run = 0; next = (big ? 2.0 : 1.25) + (r() < 0.12 ? 1.2 : r() * 0.18);
    }
  }
  return { rise, road, lots, spots: landmarks, roads, rail };
}
