// Der Umriss einer gewachsenen Landschaft: wie weit es von jedem Punkt bis zum offenen Land ist.
// Einmal je Karte auf einem feinen Raster gerechnet, damit Gelände und Wald nicht für jeden Punkt alle Felder absuchen.
import { W, H } from '../../shared/maps.ts';
import type { GameMap } from '../../shared/maps.ts';

/** Rasterpunkte je Feld und Rand rund um die Karte in Feldern. */
const K = 5, EDGE = 6;
export interface Terrain {
  /** Abstand zum offenen Land samt Felsvorsprüngen, 0 darauf. */
  off: (x: number, z: number) => number;
  /** Abstand zum nächsten Felsvorsprung. */
  rock: (x: number, z: number) => number;
  /** So weit liegt das nächste offene Land dahinter, von der Kamera aus gesehen. Was höher ist als das, verdeckt jemanden. */
  behind: (x: number, z: number) => number;
}
/** Abstand jedes Punkts zur nächsten Eins, in Feldern. Erst entlang der Spalten, dann entlang der Zeilen (Felzenszwalb). */
function spread(on: Uint8Array, w: number, h: number): Float32Array {
  const FAR = 1e6, d = new Float32Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < d.length; i++) d[i] = on[i] ? 0 : FAR;
  const line = (from: number, step: number, len: number) => {
    let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity; for (let i = 0; i < len; i++) f[i] = d[from + i * step];
    for (let i = 1; i < len; i++) { let s = 0; do { const p = v[k]; s = (f[i] + i * i - f[p] - p * p) / (2 * (i - p)); } while (s <= z[k] && --k >= 0); k++; v[k] = i; z[k] = s; z[k + 1] = Infinity; }
    k = 0; for (let i = 0; i < len; i++) { while (z[k + 1] < i) k++; d[from + i * step] = (i - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) line(x, w, h); for (let y = 0; y < h; y++) line(y * w, 1, w);
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]) / K; return d;
}
/** `ox` und `oz` sind die Lage von Zeile 0 und Spalte 0 im Bild. */
export function terrain(m: GameMap, ox: number, oz: number): Terrain {
  const [c0, r0, c1, r1] = m.rect, x0 = r0 - EDGE, z0 = c0 - EDGE, w = (r1 - r0 + 1 + EDGE * 2) * K, h = (c1 - c0 + 1 + EDGE * 2) * K;
  // Unter einer Brücke liegt der Bach, nicht der Boden
  const deck = new Set<number>(); for (const [a, b, c, d] of m.crossings) for (let r = b; r <= d; r++) for (let q = a; q <= c; q++) deck.add(q + r * W);
  const is = (c: number, r: number) => (c < 0 || r < 0 || c >= W || r >= H ? 0 : m.high[c + r * W] ? 2 : m.base[c + r * W] || deck.has(c + r * W) ? 0 : 1), open = new Uint8Array(w * h), rock = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) / K - 0.5, z = z0 + (j + 0.5) / K - 0.5, r = Math.round(x), c = Math.round(z), v = is(c, r); if (v) { open[i + j * w] = 1; if (v === 2) rock[i + j * w] = 1; continue; }
    // Treppen im Umriss füllen: In einer Ecke zwischen zwei offenen Feldern gehört das innere Dreieck noch dazu
    const a = r + Math.sign(x - r), b = c + Math.sign(z - c); if (a !== r && b !== c && is(c, a) && is(b, r) && Math.abs(x - r) + Math.abs(z - c) > 0.42) open[i + j * w] = 1;
  }
  const far = spread(open, w, h), up = spread(rock, w, h), back = new Float32Array(w * h).fill(99);
  for (let i = 0; i < w; i++) { let last = -1e4; for (let j = 0; j < h; j++) { if (open[i + j * w]) last = j; back[i + j * w] = Math.min(99, (j - last) / K); } }
  const read = (l: Float32Array, out: number) => (x: number, z: number) => {
    const u = (x - ox - x0 + 0.5) * K - 0.5, v = (z - oz - z0 + 0.5) * K - 0.5; if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) return out; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = i + j * w;
    return (l[p] * (1 - a) + l[p + 1] * a) * (1 - b) + (l[p + w] * (1 - a) + l[p + w + 1] * a) * b;
  };
  return { off: read(far, EDGE), rock: read(up, 99), behind: read(back, 99) };
}
