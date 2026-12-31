// Gemalte Oberflächen: Pinselstriche, Lichtkanten und dunkle Fugen, alles zur Laufzeit erzeugt.
import * as THREE from 'three';
type C = CanvasRenderingContext2D;
export function rnd(seed: number) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function tex(w: number, h: number, draw: (c: C, r: () => number) => void, seed = 1, repeat = true) {
  if (typeof document === 'undefined') return new THREE.Texture<HTMLCanvasElement>() as THREE.CanvasTexture;      // im Hintergrund entstehen nur Netze, siehe smith.ts
  const cv = canvas(w, h); draw(cv.getContext('2d')!, rnd(seed)); const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** Zeichnet mit Umbruch an allen Rändern, damit die Kachel nahtlos bleibt. */
const wrap = (c: C, w: number, h: number, x: number, y: number, rad: number, f: () => void) => { for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) { if (x + ox + rad < 0 || x + ox - rad > w || y + oy + rad < 0 || y + oy - rad > h) continue; c.save(); c.translate(ox, oy); f(); c.restore(); } };
const strokes = (c: C, r: () => number, w: number, h: number, n: number, len: number, wid: number, col: () => string, ang: () => number) => {
  c.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a = ang(), l = len * (0.5 + r()), dx = Math.cos(a) * l, dy = Math.sin(a) * l; c.strokeStyle = col(); c.lineWidth = wid * (0.4 + r()); wrap(c, w, h, x, y, l + wid, () => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx * 0.5 + (r() - 0.5) * 3, y + dy * 0.5, x + dx, y + dy); c.stroke(); }); }
};
export const wood = () => tex(256, 256, (c, r) => {
  for (let i = 0; i < 6; i++) {
    const x = i * 42.67, l = 34 + r() * 12, g = c.createLinearGradient(x, 0, x + 43, 0); g.addColorStop(0, hsl(29, 58, l + 17)); g.addColorStop(0.25, hsl(26, 54, l + 4)); g.addColorStop(0.8, hsl(21, 52, l - 5)); g.addColorStop(1, hsl(16, 50, l - 20)); c.fillStyle = g; c.fillRect(x, 0, 43, 256);
    for (let k = 0; k < 16; k++) { const yy = r() * 256, xx = x + 5 + r() * 33; c.strokeStyle = r() < 0.5 ? hsl(18, 50, l - 16, 0.5) : hsl(34, 66, l + 22, 0.4); c.lineWidth = 1 + r() * 2.4; c.beginPath(); c.moveTo(xx, yy); c.bezierCurveTo(xx + r() * 5 - 2, yy + 22, xx - r() * 5 + 2, yy + 44, xx, yy + 50 + r() * 44); c.stroke(); }
    c.fillStyle = 'rgba(22,8,14,.75)'; c.fillRect(x + 40, 0, 3.4, 256);
    const yy = 60 + r() * 150; c.fillStyle = hsl(14, 46, l - 22); c.beginPath(); c.ellipse(x + 21, yy, 6, 9, 0, 0, 7); c.fill(); c.strokeStyle = hsl(32, 60, l + 12, 0.7); c.lineWidth = 2; c.stroke();
  }
});
export const stone = (hue = 222, sat = 9) => tex(256, 256, (c, r) => {
  c.fillStyle = hsl(hue, sat + 6, 17); c.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 5; row++) { let x = row % 2 ? -28 : 0; const y = row * 51.2; while (x < 256) { const w = 46 + ((row * 37 + Math.round(x)) % 3) * 13, l = 56 + r() * 15, h2 = hue + (r() - 0.5) * 36; const path = () => { c.beginPath(); c.roundRect(x + 3, y + 3, w - 6, 45, 9); };
    for (const o of [0, 256]) { c.save(); c.translate(-o, 0); path(); c.save(); c.clip(); const g = c.createLinearGradient(x, y, x + w * 0.4, y + 50); g.addColorStop(0, hsl(h2 - 20, sat + 2, l + 19)); g.addColorStop(0.4, hsl(h2, sat, l)); g.addColorStop(1, hsl(h2 + 14, sat + 10, l - 21)); c.fillStyle = g; c.fillRect(x, y, w, 52);
      for (let k = 0; k < 5; k++) { c.fillStyle = r() < 0.5 ? hsl(h2, sat, l + 16, 0.35) : hsl(h2, sat + 8, l - 18, 0.35); c.beginPath(); c.ellipse(x + r() * w, y + r() * 50, 4 + r() * 11, 3 + r() * 6, r() * 3, 0, 7); c.fill(); }
      if (r() < 0.35) { c.strokeStyle = hsl(hue, 20, 18, 0.8); c.lineWidth = 2; c.beginPath(); const cx = x + 12 + r() * (w - 24); c.moveTo(cx, y + 4); c.lineTo(cx + 5, y + 16); c.lineTo(cx - 2, y + 27); c.stroke(); } c.restore(); c.restore(); }
    x += w; } }
});
export const shingle = () => tex(256, 256, (c, r) => {           // grau, die Spielerfarbe kommt vom Material
  c.fillStyle = '#3a3a3a'; c.fillRect(0, 0, 256, 256);
  for (let row = -1; row < 7; row++) for (let i = -1; i < 7; i++) { const x = i * 42.67 + (row % 2 ? 21 : 0), y = row * 36.6, l = 66 + r() * 20; c.beginPath(); c.moveTo(x + 1, y); c.lineTo(x + 42, y); c.lineTo(x + 41, y + 34); c.quadraticCurveTo(x + 21, y + 55, x + 2, y + 34); c.closePath(); const g = c.createLinearGradient(x, y, x + 12, y + 50); g.addColorStop(0, hsl(0, 0, l * 0.5)); g.addColorStop(0.55, hsl(0, 0, l)); g.addColorStop(0.9, hsl(0, 0, l + 14)); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(20,8,20,.85)'; c.lineWidth = 3; c.stroke(); }
});
export const rock = (hue = 226, sat = 9, base = 50) => tex(256, 256, (c, r) => {
  c.fillStyle = hsl(hue, sat, base); c.fillRect(0, 0, 256, 256);
  strokes(c, r, 256, 256, 130, 60, 14, () => (r() < 0.5 ? hsl(hue + 10, sat + 6, base - 22, 0.34) : hsl(38, 16, base + 22, 0.3)), () => 1.57 + (r() - 0.5) * 0.5);
  for (let i = 0; i < 90; i++) { const x = r() * 256, y = r() * 256, s = 8 + r() * 26, l = base + (r() - 0.55) * 34, n = 5 + ((r() * 3) | 0), pts = Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * 6.28) * s * (0.6 + r() * 0.6), y + Math.sin((k / n) * 6.28) * s * (0.5 + r() * 0.5)]); wrap(c, 256, 256, x, y, s * 1.3, () => { c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = hsl(hue + (l > base ? -24 : 14), sat + 4, l, 0.55); c.fill(); c.strokeStyle = hsl(hue - 30, sat, Math.min(92, l + 26), 0.4); c.lineWidth = 2; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.stroke(); }); }
});
export const grass = () => tex(512, 512, (c, r) => {
  c.fillStyle = '#4e8a2e'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 170; i++) { const x = r() * 512, y = r() * 512, s = 24 + r() * 60, col = r() < 0.5 ? hsl(98 + r() * 20, 52, 26 + r() * 8, 0.24) : hsl(72 + r() * 18, 62, 46 + r() * 10, 0.2); wrap(c, 512, 512, x, y, s, () => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, s, s * 0.6, r(), 0, 7); c.fill(); }); }
  strokes(c, r, 512, 512, 2600, 13, 2.6, () => (r() < 0.55 ? hsl(104 + r() * 24, 56, 22 + r() * 9, 0.5) : hsl(70 + r() * 24, 70, 48 + r() * 16, 0.55)), () => -1.57 + (r() - 0.5) * 1.5);
});
export const bark = () => tex(128, 128, (c, r) => { c.fillStyle = '#6b4128'; c.fillRect(0, 0, 128, 128); strokes(c, r, 128, 128, 150, 34, 5, () => (r() < 0.5 ? hsl(16, 45, 16, 0.6) : hsl(30, 55, 46, 0.5)), () => 1.57 + (r() - 0.5) * 0.3); });
export const leaf = () => tex(256, 256, (c, r) => { c.fillStyle = '#8c8c8c'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 620; i++) { const x = r() * 256, y = (i / 620) * 256, l = 38 + r() * 56; wrap(c, 256, 256, x, y, 18, () => { c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 1.6); const g = c.createLinearGradient(-6, -12, 6, 14); g.addColorStop(0, hsl(0, 0, l * 0.55)); g.addColorStop(1, hsl(0, 0, Math.min(100, l + 14))); c.fillStyle = g; c.beginPath(); c.moveTo(0, -13); c.quadraticCurveTo(10, -2, 0, 15); c.quadraticCurveTo(-10, -2, 0, -13); c.fill(); c.restore(); }); } });
export const hide = () => tex(128, 128, (c, r) => { c.fillStyle = '#c9c9c9'; c.fillRect(0, 0, 128, 128); strokes(c, r, 128, 128, 260, 15, 5, () => (r() < 0.5 ? hsl(0, 0, 100, 0.34) : hsl(280, 30, 30, 0.2)), () => 1.2 + (r() - 0.5) * 1.2); });
export const metal = () => tex(128, 128, (c, r) => { const g = c.createLinearGradient(0, 0, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#a8a8a8'); g.addColorStop(0.55, '#f4f4f4'); g.addColorStop(1, '#6e6e6e'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); strokes(c, r, 128, 128, 90, 18, 2, () => (r() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(40,20,40,.4)'), () => r() * 6); });
export const crystal = () => tex(128, 128, (c, r) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#fff'); g.addColorStop(1, '#8a8a8a'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 26; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(60,60,60,.28)'; const x = r() * 128; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 10 + r() * 24, 0); c.lineTo(x + (r() - 0.5) * 60, 128); c.fill(); } });
export const glow = () => tex(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, 1, false);
export interface Plot { field: number[][]; pass: number[][]; bog: number[][]; ledge: number[][]; hill: number[][]; isle: [x: number, y: number, r0: number, r1: number]; roads: number[][][] }
/** Der Boden einer Karte: Wiesen mit Klee, Moos und Blumen, Schotter in der Schlucht, Steinplatten auf der Insel. Der Rand läuft weich aus. */
export function turf(w: number, h: number, K: number, base: HTMLCanvasElement, plot: Plot) {
  return tex(w, h, (c, r) => {
    const blob = (x: number, y: number, s: number, col: string, a: number) => { const g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - s, y - s, 2 * s, 2 * s); c.globalAlpha = 1; }, any = <T>(l: T[]) => l[(r() * l.length) | 0], n = (w * h) / (K * K);
    c.fillStyle = c.createPattern(base, 'repeat')!; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(190,214,92,.12)'; c.fillRect(0, 0, w, h);
    // grosse Farbflächen, damit nicht alles gleich grün ist
    for (let i = 0; i < n / 9; i++) blob(r() * w, r() * h, K * (1.4 + r() * 2.6), any(['#e8dc62', '#0f5a3a', '#1c7a4e', '#c8e05a', '#6a4aa0', '#e0a040', '#0f6a6a']), 0.16 + r() * 0.22);
    for (let i = 0; i < n / 22; i++) { const x = r() * w, y = r() * h, s = K * (0.5 + r() * 0.8); for (let k = 0; k < 7; k++) blob(x + (r() - 0.5) * s, y + (r() - 0.5) * s, s * (0.3 + r() * 0.4), '#8a6236', 0.34); }                          // kahle Erde
    for (let i = 0; i < n / 16; i++) { const x = r() * w, y = r() * h, col = any(['#fff6d8', '#ffd84d', '#ff8fb0', '#b48aff', '#9fd0ff']), many = 4 + r() * 12; for (let k = 0; k < many; k++) { const px = x + (r() + r() - 1) * K * 0.9, py = y + (r() + r() - 1) * K * 0.9, s = K * (0.022 + r() * 0.03); for (let q = 0; q < 5; q++) { c.fillStyle = col; c.beginPath(); c.arc(px + Math.cos(q * 1.257) * s, py + Math.sin(q * 1.257) * s, s * 0.72, 0, 7); c.fill(); } c.fillStyle = '#e58a2a'; c.beginPath(); c.arc(px, py, s * 0.6, 0, 7); c.fill(); } }      // Blumen in Gruppen
    // Schlucht und Vorsprünge: Fels und Schotter
    /** Rechteck mit ausgefranstem Rand, als Teil des laufenden Umrisses. */
    const edge = (g: CanvasRenderingContext2D, [x0, y0, x1, y1]: readonly number[], grow: number, amp: number) => { const P4 = [[x0 - grow, y0 - grow], [x1 + grow, y0 - grow], [x1 + grow, y1 + grow], [x0 - grow, y1 + grow]]; for (let i = 0; i < 4; i++) { const [ax, ay] = P4[i], [bx, by] = P4[(i + 1) % 4], m = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / (K * 0.42))); for (let j = 0; j < m; j++) { const x = ax + ((bx - ax) * j) / m + (r() - 0.5) * amp, y = ay + ((by - ay) * j) / m + (r() - 0.5) * amp, x2 = ax + ((bx - ax) * (j + 0.5)) / m + (r() - 0.5) * amp, y2 = ay + ((by - ay) * (j + 0.5)) / m + (r() - 0.5) * amp; i || j ? g.quadraticCurveTo(x, y, x2, y2) : g.moveTo(x2, y2); } } g.closePath(); };
    /** Viele auf einmal füllen: Der Weichzeichner läuft je Füllung einmal und ist teuer. */
    const rags = (g: CanvasRenderingContext2D, l: readonly number[][], grow: number, amp: number) => { g.beginPath(); for (const b of l) edge(g, b, grow, amp); g.fill(); }, rag = (g: CanvasRenderingContext2D, b: readonly number[], grow: number, amp: number) => rags(g, [b as number[]], grow, amp);
    c.save(); c.filter = `blur(${K * 0.14}px)`; c.fillStyle = '#a08a78'; rags(c, [...plot.pass, ...plot.ledge], K * 0.02, K * 0.75); c.restore();
    for (const b of [...plot.pass, ...plot.ledge]) {
      const [x0, y0, x1, y1] = b, w0 = x1 - x0, h0 = y1 - y0, m = (w0 * h0) / (K * K);
      for (let i = 0; i < m * 1.6; i++) blob(x0 + r() * w0, y0 + r() * h0, K * (0.3 + r() * 0.7), any(['#6f5f58', '#c9b196', '#8a7f94', '#5a4f4c']), 0.35);
      for (let i = 0; i < m * 28; i++) { const z = K * (0.025 + r() * r() * 0.13); c.fillStyle = any(['#c8b4a0', '#7a6a64', '#b89a80', '#8f8494', '#dccab4']); c.globalAlpha = 0.5 + r() * 0.4; c.beginPath(); c.ellipse(x0 + w0 * (0.5 + (r() + r() - 1) * 0.66), y0 + h0 * (0.5 + (r() + r() - 1) * 0.66), z, z * (0.5 + r() * 0.4), r() * 3, 0, 7); c.fill(); } c.globalAlpha = 1;
      // Moos und Gras wachsen vom Rand herein
      for (let i = 0; i < (w0 + h0) / K * 2.4; i++) { const e = r(), x = r() < 0.5 ? (r() < 0.5 ? x0 : x1) + (r() - 0.5) * K : x0 + e * w0, y = x === x0 + e * w0 ? (r() < 0.5 ? y0 : y1) + (r() - 0.5) * K : y0 + r() * h0; for (let k = 0; k < 6; k++) blob(x + (r() - 0.5) * K * 0.6, y + (r() - 0.5) * K * 0.6, K * (0.12 + r() * 0.26), any(['#5f9a3a', '#7fb04a', '#4a7f3c', '#96b45a']), 0.6); }
      // Risse
      c.strokeStyle = 'rgba(60,46,48,.45)'; for (let i = 0; i < m * 0.35; i++) { let x = x0 + r() * w0, y = y0 + r() * h0, a = r() * 6.3; c.lineWidth = K * (0.02 + r() * 0.025); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * K * 0.18; y += Math.sin(a) * K * 0.18; c.lineTo(x, y); } c.stroke(); }
    }
    // Anhöhen: sonnige Kuppen mit trockenem Gras und flachen Steinen, heller als die Wiese unten
    if (plot.hill.length) { c.save(); c.filter = `blur(${K * 0.1}px)`; c.fillStyle = 'rgba(246,222,140,.5)'; rags(c, plot.hill, 0, K * 0.3); c.restore(); }
    for (const [x0, y0, x1, y1] of plot.hill) { const m = ((x1 - x0) * (y1 - y0)) / (K * K), X = () => x0 + r() * (x1 - x0), Y = () => y0 + r() * (y1 - y0); for (let i = 0; i < m * 2; i++) blob(X(), Y(), K * (0.6 + r() * 0.5), any(['#ffe98a', '#e9d860', '#f4e6a0']), 0.34); for (let i = 0; i < m * 1.2; i++) { const z = K * (0.05 + r() * 0.1); c.fillStyle = any(['#d8c8a8', '#b8a48a', '#efe2c4']); c.beginPath(); c.ellipse(X(), Y(), z, z * 0.65, r() * 3, 0, 7); c.fill(); } }
    // Stadt: Schrebergärten und Rasenplätze, dazwischen Kieswege, darüber gepflasterte Strassen
    if (plot.roads.length) {
      // Zufällig geteilt: Kein Garten ist gleich gross wie der nächste, viele liegen einfach als Wiese da
      const cut = (x0: number, y0: number, x1: number, y1: number, deep: number): number[][] => { const w = x1 - x0, h = y1 - y0, wide = w > h * (0.8 + r() * 0.5); if (deep > 6 || Math.max(w, h) < K * (2.4 + r() * 2.6)) return [[x0, y0, x1, y1]]; const t = 0.32 + r() * 0.36; return wide ? [...cut(x0, y0, x0 + w * t, y1, deep + 1), ...cut(x0 + w * t, y0, x1, y1, deep + 1)] : [...cut(x0, y0, x1, y0 + h * t, deep + 1), ...cut(x0, y0 + h * t, x1, y1, deep + 1)]; };
      for (const b of plot.field) for (const [ax, ay, bx, by] of cut(b[0], b[1], b[2], b[3], 0)) {
        const v = r(); if (v < 0.36) continue; const cx = (ax + bx) / 2, cy = (ay + by) / 2, w = bx - ax - K * (0.3 + r() * 0.4), h = by - ay - K * (0.3 + r() * 0.4); c.save(); c.translate(cx, cy); c.rotate((r() - 0.5) * 0.09); const box = [-w / 2, -h / 2, w / 2, h / 2];
        c.globalAlpha = 0.5; c.strokeStyle = '#d6c49c'; c.lineWidth = K * 0.16; c.fillStyle = v < 0.6 ? any(['#7fbf4a', '#96cc5c', '#6fae44']) : v < 0.86 ? any(['#8a6238', '#7a5630', '#946c40']) : v < 0.94 ? '#cdbb96' : '#b4d264'; rag(c, box, 0, K * 0.3); if (v > 0.6) { c.globalAlpha = 0.35; c.stroke(); } 
        if (v >= 0.6 && v < 0.86) { const up = r() < 0.4, L = up ? h : w, S = up ? w : h, rows = Math.max(2, Math.round(S / (K * 0.42))); for (let q = 0; q < rows; q++) { const g = any(['#4f9a34', '#86c23c', '#b0d050', '#d8643a', '#9a6ad0', '#5fae48']), y = -S / 2 + ((q + 0.5) * S) / rows; if (r() < 0.12) continue; for (let x = -L / 2 + K * 0.2; x < L / 2 - K * 0.15; x += K * (0.15 + r() * 0.09)) { if (r() < 0.08) continue; c.fillStyle = r() < 0.85 ? g : '#eef0a0'; c.globalAlpha = 0.85; const e = y + (r() - 0.5) * K * 0.09; c.beginPath(); c.ellipse(up ? e : x, up ? x : e, K * (0.045 + r() * 0.05), K * (0.04 + r() * 0.04), r() * 3, 0, 7); c.fill(); } } }
        c.restore();
      }
      c.globalAlpha = 1;
      const line = (l: number[][]) => { c.beginPath(); c.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length - 1; i++) c.quadraticCurveTo(l[i][0], l[i][1], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2); c.lineTo(l[l.length - 1][0], l[l.length - 1][1]); }; c.lineCap = c.lineJoin = 'round';
      const [ix, iy, , ir] = plot.isle; for (const [wd, col] of [[2.0, '#d8cbb4'], [1.66, '#77706e'], [1.5, '#8d8682']] as const) { c.strokeStyle = col; c.lineWidth = wd * K; for (const l of plot.roads) { line(l); c.stroke(); } c.beginPath(); c.arc(ix, iy, ir + K * 0.95, 0, 7); c.stroke(); }
      const stone = (x: number, y: number, t: number) => { const l = 44 + r() * 24; c.fillStyle = `hsl(${20 + r() * 30},${4 + r() * 6}%,${l}%)`; c.save(); c.translate(x, y); c.rotate(t); c.fillRect(-K * 0.085, -K * 0.055, K * 0.17, K * 0.11); c.restore(); };
      for (const l of plot.roads) for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], d = Math.hypot(bx - ax, by - ay), t = Math.atan2(by - ay, bx - ax), straight = Math.abs(by - ay) < K * 0.5; if (!straight) continue; for (let q = 0; q < d; q += K * 0.2) for (let e = -0.68; e < 0.7; e += 0.135) stone(ax + ((bx - ax) * q) / d + (Math.round(e / 0.135) & 1) * K * 0.1, ay + ((by - ay) * q) / d + e * K, t + (r() - 0.5) * 0.15); }
    }
    // Sumpf: ein ausgefranster Tümpel. Moosiger Rand, Schlamm, in der Mitte stehendes Wasser mit Linsen
    for (const b of plot.bog) {
      const [x0, y0, x1, y1] = b, w0 = x1 - x0, h0 = y1 - y0, m = (w0 * h0) / (K * K), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, p = r() * 9;
      const pool = (grow: number, wob: number) => { c.beginPath(); for (let i = 0; i <= 90; i++) { const t = (i / 90) * 6.2832, q = Math.cos(t), e = Math.sin(t), n = 1 + (Math.sin(t * 3 + p) * 0.5 + Math.sin(t * 7 + p * 2.3) * 0.3 + Math.sin(t * 13 + p * 5) * 0.2) * wob; c.lineTo(cx + Math.sign(q) * Math.abs(q) ** 0.62 * (w0 / 2 + grow * K) * n, cy + Math.sign(e) * Math.abs(e) ** 0.62 * (h0 / 2 + grow * K) * n); } c.closePath(); };
      c.save(); c.filter = `blur(${K * 0.2}px)`; c.fillStyle = 'rgba(58,82,34,.75)'; pool(0.5, 0.1); c.fill(); c.filter = `blur(${K * 0.1}px)`; c.fillStyle = 'rgba(66,54,34,.95)'; pool(0.12, 0.13); c.fill(); c.restore();
      c.save(); pool(0.2, 0.13); c.clip(); for (let i = 0; i < m * 3; i++) blob(x0 + r() * w0, y0 + r() * h0, K * (0.2 + r() * 0.5), any(['#3b4a24', '#4a3a22', '#2c3a2a', '#5a4a2c', '#51602c']), 0.55);
      // Wasser in mehreren Lachen, die ineinanderlaufen
      const lakes = Array.from({ length: Math.max(3, Math.round(m * 0.45)) }, () => [cx + (r() - 0.5) * w0 * 0.72, cy + (r() - 0.5) * h0 * 0.72, K * (0.35 + r() * 0.5), r() * 3] as const);
      for (const [f, k, o] of [['#1e2a20', 1.16, 0.9], ['#2f5a58', 1, 1], ['#4d8a86', 0.72, 0.55]] as const) { c.fillStyle = f; c.globalAlpha = o; for (const [x, y, z, t] of lakes) { c.beginPath(); c.ellipse(x, y, z * k, z * k * 0.68, t, 0, 7); c.fill(); } } c.globalAlpha = 1;
      for (const [x, y, z] of lakes) { c.strokeStyle = 'rgba(214,244,238,.6)'; c.lineWidth = K * 0.035; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, z * 0.55, 3.6, 4.7); c.stroke(); for (let i = 0; i < 5; i++) { const t = r() * 6.3, d = z * (0.3 + r() * 0.5); c.fillStyle = any(['#8fc04c', '#6fa83e', '#a9d060']); c.beginPath(); c.ellipse(x + Math.cos(t) * d, y + Math.sin(t) * d * 0.7, K * (0.05 + r() * 0.05), K * (0.04 + r() * 0.03), t, 0.4, 6); c.fill(); } }
      c.restore();
    }
    // Insel und Uferweg: alte Steinplatten im Kreis
    { const [x, y, r0, r1] = plot.isle; const ring = (a: number, b: number, m: number, keep: number) => { for (let i = 0; i < m; i++) { if (r() > keep) continue; const t0 = ((i + r() * 0.12) / m) * 6.283, t1 = ((i + 0.8 + r() * 0.14) / m) * 6.283, l = 52 + r() * 24, jog = (r() - 0.5) * K * 0.12, slant = (r() - 0.5) * 0.05; c.fillStyle = `hsl(${222 + r() * 30},${9 + r() * 8}%,${l}%)`; c.beginPath(); c.arc(x, y, b + jog, t0, t1 + slant); c.arc(x, y, a + jog * 0.7, t1 - slant, t0 + slant, true); c.closePath(); c.fill(); c.strokeStyle = 'rgba(30,24,50,.55)'; c.lineWidth = K * 0.03; c.stroke(); } }; for (let k = 0; k < 4; k++) ring(r0 * (0.3 + k * 0.17), r0 * (0.455 + k * 0.17), 9 + k * 6, 1); ring(r1 + K * 0.12, r1 + K * 0.5, 46, 0.82); ring(r1 + K * 0.55, r1 + K * 0.95, 52, 0.4); }
    // Maske
    c.globalCompositeOperation = 'destination-in'; const cv = canvas(Math.ceil(w / 4), Math.ceil(h / 4)), m = cv.getContext('2d')!; m.scale(0.25, 0.25); m.filter = `blur(${K * 0.04}px)`; m.fillStyle = '#fff';      // in einem Viertel der Grösse, die Ränder sind ohnehin weich
    rags(m, [...plot.field, ...plot.pass, ...plot.ledge], K * 0.45, K * 0.8); c.drawImage(cv, 0, 0, w, h);
  }, 5, false);
}

// ---------- Weisse Masken für Effekte, die Farbe kommt vom Material ----------
const mask = (n: number, draw: (c: C, r: () => number) => void, seed = 3) => tex(n, n, draw, seed, false);
const soft = (c: C, x: number, y: number, r: number, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.35, `rgba(255,255,255,${a * 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
export const flare = () => mask(256, c => { soft(c, 128, 128, 70); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 8; i++) { c.save(); c.translate(128, 128); c.rotate((i / 8) * Math.PI * 2 + 0.2); const l = i % 2 ? 72 : 124, g = c.createLinearGradient(0, 0, l, 0); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -9); c.lineTo(l, 0); c.lineTo(0, 9); c.fill(); c.restore(); } });
export const wave = () => mask(256, c => { const g = c.createRadialGradient(128, 128, 60, 128, 128, 127); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,.14)'); g.addColorStop(0.84, 'rgba(255,255,255,.95)'); g.addColorStop(0.92, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
export const smoke = () => mask(128, (c, r) => { for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = r() * 30; soft(c, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 18 + r() * 18, 0.42); } });
export const crack = () => mask(512, (c, r) => { soft(c, 256, 256, 120, 0.75); c.strokeStyle = '#fff'; c.lineCap = 'round'; const go = (x: number, y: number, a: number, w: number, l: number) => { while (l > 0 && w > 0.8) { const nx = x + Math.cos(a) * 20, ny = y + Math.sin(a) * 20; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); x = nx; y = ny; a += (r() - 0.5) * 0.95; w *= 0.88; l -= 20; if (r() < 0.24) go(x, y, a + (r() < 0.5 ? 0.8 : -0.8), w * 0.7, l * 0.6); } }; for (let i = 0; i < 9; i++) go(256, 256, (i / 9) * 6.28 + r() * 0.4, 17, 240); });
export const slash = () => mask(256, c => { for (const [w, a] of [[0, 0.35], [10, 0.6], [20, 1]] as const) { c.fillStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.moveTo(14, 176); c.quadraticCurveTo(120, 14 + w, 244, 120); c.quadraticCurveTo(128, 66 + w * 1.1, 14, 176); c.fill(); } });
/** Zauberkreis mit erfundenen Runen, je Volk eine andere Form in der Mitte. */
export const rune = (race: number) => mask(512, (c, r) => {
  c.translate(256, 256); soft(c, 0, 0, 250, 0.22); c.strokeStyle = c.fillStyle = '#fff'; const ring = (q: number, w: number) => { c.lineWidth = w; c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); }; ring(240, 7); ring(228, 2); ring(178, 4); ring(98, 3);
  for (let i = 0; i < 20; i++) { c.save(); c.rotate((i / 20) * 6.283); c.translate(0, -203); c.lineWidth = 4.5; c.lineJoin = 'round'; c.beginPath(); for (let k = 0; k < 3; k++) { c.moveTo((r() - 0.5) * 22, (r() - 0.5) * 30); c.lineTo((r() - 0.5) * 22, (r() - 0.5) * 30); c.lineTo((r() - 0.5) * 22, (r() - 0.5) * 30); } c.stroke(); c.restore(); }
  const n = [3, 5, 6, 7][race], step = [1, 2, 2, 3][race]; for (const o of race === 0 ? [0, Math.PI] : [0]) { c.lineWidth = 5; c.beginPath(); for (let i = 0; i <= n; i++) { const a = o + ((i * step) / n) * 6.283 - 1.57; i ? c.lineTo(Math.cos(a) * 176, Math.sin(a) * 176) : c.moveTo(Math.cos(a) * 176, Math.sin(a) * 176); } c.stroke(); }
  if (race === 2) { c.lineWidth = 5; for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * 1.047); c.beginPath(); c.moveTo(0, -176); c.lineTo(0, 176); c.stroke(); c.restore(); } } for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 - 1.57; soft(c, Math.cos(a) * 176, Math.sin(a) * 176, 34); }
}, 11 + race);
/** Kachelbares Rauschen für Lichtsäulen und Schleier. */
export const noise = () => tex(128, 128, (c, r) => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 90; i++) { const x = r() * 128, y = r() * 128, q = 8 + r() * 22; wrap(c, 128, 128, x, y, q, () => soft(c, x, y, q, 0.32)); } }, 5);
