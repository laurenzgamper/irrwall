// Die Karten. Alle liegen im selben Rahmen aus W mal H Feldern, was nicht dazugehört, ist gesperrt.
// Auf dem Bildschirm laufen die Zeilen von links nach rechts und die Spalten von oben nach unten.
//
// Jede Bahn: Tor, erstes Feld, Schlucht mit Felsvorsprüngen, zweites Feld. Am Ende steht die Quelle auf
// einer Insel, über den Wassergraben führen Brücken. Allein gibt es eine Bahn, zu mehreren hat jede
// Person ihre eigene mit eigenem Tor und eigener Welle. Vor der Quelle bauen alle.
//
// Auf Feldern liegen nie Hindernisse: Schon ein Stein würde eine enge Schlangenlinie verstopfen.
export const W = 61, H = 67;
/** Bereiche: 0 bis 7 gehört die Bahn dieser Person, SHARED allen, VOID ist Landschaft. */
export const SHARED = -1, VOID = -2;
export type Rect = [c0: number, r0: number, c1: number, r1: number];
/** side: -1 kommt von links, 1 von rechts. rect umfasst die ganze Bahn. */
export interface Gate { cell: number; side: -1 | 1; rect: Rect; fields: Rect[]; pass: Rect }
export interface GameMap {
  id: number; rect: Rect; rects: Rect[]; gates: Gate[]; exit: number; well: [col: number, row: number];
  ledges: Rect[]; ridge: Rect[]; bogs: Rect[];
  bridges: Rect[];                 // in der Reihenfolge der Seiten, siehe `sides`
  sides: (-1 | 1)[];               // Seiten, von denen jemand kommt
  base: Uint8Array;                // 1 = hier geht nie jemand durch
  keep: Uint8Array;                // 1 = begehbar, aber nicht bebaubar: Tore, Brücken, Quelle
  high: Uint8Array;                // 1 = Felsvorsprung: Gegner kommen nicht hinauf, Leute dürfen dort stehen und sehen weiter
  mud: Uint8Array;                 // 1 = Sumpf: Wer zu Fuss geht, kommt langsamer voran
  zone: Int8Array;
  /** Halbmesser der Insel und des Wassergrabens in Feldern. */
  isle: number; moat: number;
  town: Town | null;
}
/** Eine Karte nach einem echten Ort: Name je Tor, benannte Hügel zum Besetzen, Bäche als Linien aus Spalte und Zeile, dazu die Streifen zwischen den Bahnen, in denen Wasser statt Fels liegt. */
export interface Town { name: string; gates: string[]; peaks: { name: string; rect: Rect }[]; streams: [col: number, row: number][][]; strips: Rect[] }
const FIELD = 9, PASS = 5, WIDE = 13, LONG = FIELD * 2 + PASS, YARD = 21;      // Zeilen je Feld, Länge der Schlucht, Breite und Länge einer Bahn, Länge des gemeinsamen Feldes
const at = (c: number, r: number) => c + r * W;
/** Eine Bahn ab Spalte c0. Von links beginnt sie bei Zeile 0, von rechts in der letzten. */
function lane(c0: number, side: -1 | 1): { gate: Gate; ledges: Rect[] } {
  const span = (c1: number, c2: number, r1: number, r2: number): Rect => (side < 0 ? [c0 + c1, r1, c0 + c2, r2] : [c0 + c1, H - 1 - r2, c0 + c2, H - 1 - r1]), mid = WIDE >> 1, p0 = FIELD, p1 = FIELD + PASS - 1;
  return { gate: { cell: at(c0 + mid, side < 0 ? 0 : H - 1), side, rect: span(0, WIDE - 1, 0, LONG - 1), fields: [span(0, WIDE - 1, 0, p0 - 1), span(0, WIDE - 1, p1 + 1, LONG - 1)], pass: span(mid - 1, mid + 1, p0, p1) }, ledges: [span(mid - 3, mid - 2, p0, p1), span(mid + 2, mid + 3, p0, p1)] };
}
function make(id: number, lanes: ReturnType<typeof lane>[], yard: Rect, well: [number, number], ridge: Rect[], hills: Rect[] = [], bogs: Rect[] = [], town: Town | null = null): GameMap {
  const ISLE = town ? 4.2 : 2.7, MOAT = ISLE + 1.7;
  const base = new Uint8Array(W * H).fill(1), keep = new Uint8Array(W * H), high = new Uint8Array(W * H), mud = new Uint8Array(W * H), zone = new Int8Array(W * H).fill(VOID), [wc, wr] = well, own = lanes.length > 1;
  const each = ([c0, r0, c1, r1]: Rect, f: (cell: number, c: number, r: number) => void) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) f(at(c, r), c, r); };
  lanes.forEach(({ gate, ledges }, i) => { for (const r of [...gate.fields, gate.pass]) each(r, c => { base[c] = 0; zone[c] = own ? i : SHARED; }); for (const r of ledges) each(r, c => { high[c] = 1; zone[c] = own ? i : SHARED; }); keep[gate.cell] = 1; });
  // Quelle auf der Insel, Graben ringsum, eine Brücke von jeder Seite, von der jemand kommt
  each(yard, (cell, c, r) => { const d = Math.hypot(c - wc, r - wr); if (d > ISLE && d <= MOAT) return; base[cell] = 0; zone[cell] = SHARED; if (Math.max(Math.abs(c - wc), Math.abs(r - wr)) <= 1) keep[cell] = 1;
    if (town && d <= ISLE) { keep[cell] = 1; if (Math.abs(c - wc) > 1) base[cell] = 1; } });                          // in der Altstadt führt nur die Marktgasse zur Kirche
  const sides = [...new Set(lanes.map(l => l.gate.side))], bridges = sides.map((s): Rect => (s < 0 ? [wc - 1, wr - Math.floor(MOAT), wc + 1, wr - Math.ceil(ISLE)] : [wc - 1, wr + Math.ceil(ISLE), wc + 1, wr + Math.floor(MOAT)])); for (const b of bridges) each(b, c => { base[c] = 0; keep[c] = 1; zone[c] = SHARED; });
  // Gelände: Felsen im gemeinsamen Feld, Sumpf vor der Quelle und auf dem Grund jeder Schlucht
  bogs = [...bogs, ...lanes.map(({ gate: { pass: [c0, r0, c1, r1] } }): Rect => [c0, r0 + 1, c1, r1 - 1])]; for (const r of hills) each(r, c => { base[c] = high[c] = 1; }); for (const r of bogs) each(r, c => { if (!base[c]) mud[c] = 1; });
  // Ein Bach im gemeinsamen Feld ist eine Furt: Man watet durch, aber niemand baut darin
  for (const s of town?.streams ?? []) { const p = bend(s); each(yard, (cell, c, r) => { if (!base[cell] && !keep[cell] && p.some(([x, y]) => (x - c) ** 2 + (y - r) ** 2 < 0.8)) mud[cell] = keep[cell] = 1; }); }
  const rects = [...lanes.flatMap(l => [...l.gate.fields, l.gate.pass]), yard], all = [...lanes.map(l => l.gate.rect), yard, ...ridge], rect: Rect = [Math.min(...all.map(r => r[0])), Math.min(...all.map(r => r[1])), Math.max(...all.map(r => r[2])), Math.max(...all.map(r => r[3]))];
  return { id, rect, rects, gates: lanes.map(l => l.gate), exit: at(wc, wr), well, ledges: [...lanes.flatMap(l => l.ledges), ...hills], ridge, bogs, bridges, sides, base, keep, high, mud, zone, isle: ISLE, moat: MOAT, town };
}
/** Zieht eine weiche Linie durch die Punkte eines Bachs. */
export function bend(l: [number, number][], n = 8): [number, number][] {
  const out: [number, number][] = [], at = (i: number) => l[Math.max(0, Math.min(l.length - 1, i))];
  for (let i = 0; i < l.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([q(0), q(1)]); }
  out.push(l[l.length - 1]); return out;
}
/** Rechteck um eine Mitte, `a` Spalten und `b` Zeilen nach jeder Seite. */
const box = (c: number, r: number, a: number, b: number): Rect => [c - a, r - b, c + a, r + b];
const RIDGE = 3, STEP = WIDE + RIDGE, MIDDLE = STEP / 2;
/** Karte für zwei bis acht Bahnen: `left` kommen von links, `right` von rechts. Die Seite mit weniger Bahnen steht in der Mitte. */
function camp(left: number, right: number): GameMap {
  const wide = Math.max(left, right) * STEP - RIDGE, cols = (n: number) => Array.from({ length: n }, (_, i) => (wide - (n * STEP - RIDGE)) / 2 + i * STEP), L = cols(left), R = cols(right);
  const wc = wide >> 1, wr = H >> 1, sides = [left ? -1 : 0, right ? 1 : 0].filter(Boolean), ridge = [...L.slice(1).map((c): Rect => [c - RIDGE, 0, c - 1, LONG - 1]), ...R.slice(1).map((c): Rect => [c - RIDGE, H - LONG, c - 1, H - 1])];
  return make(left + right, [...L.map(c => lane(c, -1)), ...R.map(c => lane(c, 1))], [0, LONG, wide - 1, LONG + YARD - 1], [wc, wr], ridge, [-1, 1].flatMap(a => [-1, 1].map(b => box(wc + a * 8, wr + b * 6, 1, 1))), sides.map(b => box(wc, wr + b * 7, 3, 1)));
}
/**
 * Winterthur, schematisch und nach Norden ausgerichtet: Links liegen Veltheim, Wülflingen und Töss, rechts Oberwinterthur, Seen und Mattenbach, in der Mitte die Altstadt.
 * Die Eulach fliesst von Osten her durch den Stadtgraben und weiter nach Westen in die Töss. Alle sechs Bahnen gibt es immer, auch wenn weniger Leute spielen.
 * Die Reihenfolge der Tore entscheidet, wer wo anfängt und welches Tor als nächstes aufgeht.
 */
function winterthur(id: number): GameMap {
  const [n, m, s] = [0, STEP, STEP * 2], end = s + WIDE - 1, wc = end >> 1, wr = H >> 1, a = LONG - 1, b = H - LONG;
  const peaks = [{ name: 'Wolfensberg', rect: box(8, wr - 5, 1, 1) }, { name: 'Goldenberg', rect: box(5, wr + 5, 1, 2) }, { name: 'Brühlberg', rect: box(38, wr - 3, 2, 1) }, { name: 'Heiligberg', rect: box(33, wr + 6, 1, 1) }];
  return make(id, [lane(s, -1), lane(n, 1), lane(m, -1), lane(m, 1), lane(n, -1), lane(s, 1)], [0, LONG, end, LONG + YARD - 1], [wc, wr], [[m - RIDGE, 0, m - 1, a], [s - RIDGE, b, s - 1, H - 1]], peaks.map(p => p.rect), [], {
    name: 'Winterthur', gates: ['Töss', 'Oberwinterthur', 'Wülflingen', 'Seen', 'Veltheim', 'Mattenbach'], peaks, strips: [[s - RIDGE, 0, s - 1, a], [m - RIDGE, b, m - 1, H - 1]],
    streams: [[[14, 112], [13, 90], [14.4, 72], [14, 66], [14.2, 58], [13.7, 50], [14, 45], [15.2, 42], [17, 39.6], [18.6, 37.6]], [[25.4, 28.6], [27, 26.6], [29, 24.4], [30, 21.5], [30.3, 14], [29.7, 6], [30, 0], [31.5, -5], [37, -9], [47, -12], [60, -14]]],
  });
}
/** Tore, die später aufgehen, wenn `own` die Tore der Mitspielenden sind. Zuerst jene auf einer Seite, die schon jemand hütet: Sie führen über dieselbe Brücke. */
export const laterGates = (m: GameMap, own: number[]) => { const near = (i: number) => own.some(o => m.gates[o]?.side === m.gates[i].side); return m.gates.map((_, i) => i).filter(i => !own.includes(i)).sort((a, b) => +near(b) - +near(a) || a - b); };
/** Nummer der Winterthurer Karte. */
export const TOWN = 9;
/** MAPS[n] ist die Karte für n Personen, MAPS[TOWN] die Stadt für alle. Zwischen zwei Bahnen liegt ein drei Felder breiter Felsgrat. */
export const MAPS: GameMap[] = (() => { const solo = make(1, [lane(MIDDLE, -1)], [MIDDLE, LONG, MIDDLE + WIDE - 1, LONG + 15], [MIDDLE + (WIDE >> 1), LONG + 10], [], [box(MIDDLE + 1, LONG + 4, 1, 1), box(MIDDLE + WIDE - 2, LONG + 4, 1, 1)], [box(MIDDLE + (WIDE >> 1), LONG + 3, 2, 1)]); return [solo, solo, camp(2, 0), camp(2, 1), camp(2, 2), camp(3, 2), camp(3, 3), camp(4, 3), camp(4, 4), winterthur(TOWN)]; })();
/** Darf diese Person hier bauen? Eigene Bahn und gemeinsames Feld ja. Bahnen von Leuten, die weg sind, stehen allen offen. Wer keine Bahn hat, hilft überall. */
export const mayBuild = (m: GameMap, cell: number, slot: number, online: (slot: number) => boolean) => { const z = m.zone[cell]; return z === SHARED || z === slot || (z >= 0 && (slot >= m.gates.length || !online(z))); };
/** Feld der Einzelkarte, gezählt ab ihrer Ecke. */
export const solo = (c: number, r: number) => at(c + MIDDLE, r);
