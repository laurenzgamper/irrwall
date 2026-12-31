// Die Karten. Alle liegen im selben Rahmen aus W mal H Feldern, was nicht dazugehört, ist gesperrt.
// Auf dem Bildschirm laufen die Zeilen von links nach rechts und die Spalten von oben nach unten.
//
// Die Lichtung ist ein Tal: Tor, erste Wiese, Bach mit Brücke, zweite Wiese. Allein drückt danach ein Felsen
// den Weg auf die andere Seite. Am Ende steht die Quelle auf einer Insel, über den Wassergraben führen Brücken. Zu mehreren hat jede
// Person ihr eigenes Tal mit eigenem Tor und eigener Welle. Vor der Quelle bauen alle.
//
// Den Umriss eines Tals zeichnen `TAL` und `SEITENTAL` Zeile für Zeile. In `fields` liegen nie Hindernisse: Schon ein
// Stein würde eine enge Schlangenlinie verstopfen. Wo eine Mauerreihe anfängt und aufhört, sagt `ends`.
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
  crossings: Rect[];               // Brücken über Bäche
  sides: (-1 | 1)[];               // Seiten, von denen jemand kommt
  base: Uint8Array;                // 1 = hier geht nie jemand durch
  keep: Uint8Array;                // 1 = begehbar, aber nicht bebaubar: Tore, Brücken, Furten, Quelle
  high: Uint8Array;                // 1 = Felsvorsprung: Gegner kommen nicht hinauf, Leute dürfen dort stehen und sehen weiter
  mud: Uint8Array;                 // 1 = Sumpf: Wer zu Fuss geht, kommt langsamer voran
  zone: Int8Array;
  /** Halbmesser der Insel und des Wassergrabens in Feldern. */
  isle: number; moat: number;
  /** Bäche als Linien aus Spalte und Zeile. In gewachsener Landschaft geht niemand hindurch, ausser über eine Brücke. In der Stadt sind sie auf offenem Land eine Furt. */
  streams: Line[];
  /** Gewachsene Landschaft mit krummen Rändern statt Rechtecken. */
  wild: boolean;
  town: Town | null;
}
export type Line = [col: number, row: number][];
/** Eine Karte nach einem echten Ort: Name je Tor, benannte Hügel zum Besetzen, dazu die Streifen zwischen den Bahnen, in denen Wasser statt Fels liegt. */
export interface Town { name: string; gates: string[]; peaks: { name: string; rect: Rect }[]; strips: Rect[] }
const FIELD = 9, PASS = 5, WIDE = 13, LONG = FIELD * 2 + PASS, YARD = 21;      // Zeilen je Feld, Länge der Schlucht, Breite und Länge einer Bahn, Länge des gemeinsamen Feldes
const at = (c: number, r: number) => c + r * W;
/** `open` und `rock` sind einzelne Zeilenstücke: offenes Land und Felsen, auf denen Leute stehen dürfen. */
interface Lane { gate: Gate; open: Rect[]; rock: Rect[]; bridge?: Rect; bog?: Rect }
/** Eine gerade Bahn ab Spalte c0. Von links beginnt sie bei Zeile 0, von rechts in der letzten. */
function lane(c0: number, side: -1 | 1): Lane {
  const span = (c1: number, c2: number, r1: number, r2: number): Rect => (side < 0 ? [c0 + c1, r1, c0 + c2, r2] : [c0 + c1, H - 1 - r2, c0 + c2, H - 1 - r1]), mid = WIDE >> 1, p0 = FIELD, p1 = FIELD + PASS - 1;
  const fields = [span(0, WIDE - 1, 0, p0 - 1), span(0, WIDE - 1, p1 + 1, LONG - 1)], pass = span(mid - 1, mid + 1, p0, p1);
  return { gate: { cell: at(c0 + mid, side < 0 ? 0 : H - 1), side, rect: span(0, WIDE - 1, 0, LONG - 1), fields, pass }, open: [...fields, pass], rock: [span(mid - 3, mid - 2, p0, p1), span(mid + 2, mid + 3, p0, p1)] };
}
/** Der Umriss eines Tals, Zeile für Zeile vom Tor weg: `4-12` ist offenes Land, `^5-7` eine Anhöhe zum Besetzen, alles andere Wildnis. `bridge` liegt über dem Bach, `bog` ist der Sumpf am Ufer dahinter. */
interface Valley { wide: number; gate: number; fields: [r0: number, r1: number][]; pass: [r0: number, r1: number]; bridge: Rect; bog: Rect; rows: string }
/** Das Tal für eine Person. */
const TAL: Valley = { wide: 17, gate: 8, fields: [[0, 9], [14, 23]], pass: [10, 13], bridge: [10, 11, 12, 12], bog: [7, 14, 12, 20], rows: `
  5-12 | 2-13 | 0-13 | 0-14 | 0-14 | 0-14 | 1-15 | 1-15 | ^0-1 2-15 | ^1-3 4-14
  ^2-9 10-13 ^14-15 | 10-12 | 10-12 | ^2-8 9-13 ^14-16
  ^1-5 6-15 | ^0-3 4-16 | ^0-2 3-16 | 2-16 | 1-16 | 1-16 | 0-15 | 0-15 | 0-15 | 0-14
  1-6 ^7-10 | 2-4 ^5-10 | 2-4 ^5-9 | 2-6 ^7-10` };
/** Das Tal je Person, wenn mehrere spielen. Jedes zweite ist gespiegelt, darum sind alle gleich lang. */
const SEITENTAL: Valley = { wide: WIDE, gate: 6, fields: [[0, 8], [14, 22]], pass: [9, 13], bridge: [8, 10, 10, 11], bog: [7, 13, 11, 15], rows: `
  2-10 | 1-11 | 0-12 | 0-12 | 0-12 | 0-12 | 0-12 | 0-12 | ^0-1 2-12
  ^1-7 8-11 ^12-12 | 8-10 | 8-10 | ^1-7 8-11 ^12-12 | ^0-5 6-11 ^12-12
  ^0-1 2-12 | 1-12 | 0-12 | 0-12 | 0-12 | 0-12 | 0-12 | 0-12 | 1-12` };
/** Legt ein Tal ab Spalte c0 aus, auf Wunsch gespiegelt oder von rechts her. */
function valley(v: Valley, c0: number, side: -1 | 1, flip = false): Lane {
  const C = (c: number) => c0 + (flip ? v.wide - 1 - c : c), R = (r: number) => (side < 0 ? r : H - 1 - r), span = (c1: number, c2: number, r1: number, r2: number): Rect => [Math.min(C(c1), C(c2)), Math.min(R(r1), R(r2)), Math.max(C(c1), C(c2)), Math.max(R(r1), R(r2))];
  const part = ([a, b, c, d]: Rect) => span(a, c, b, d), rows = v.rows.trim().split(/\s*[|\n]\s*/), open: Rect[] = [], rock: Rect[] = []; rows.forEach((l, r) => { for (const p of l.split(' ')) { const [a, b] = p.replace('^', '').split('-').map(Number); (p[0] === '^' ? rock : open).push(span(a, b, r, r)); } });
  return { gate: { cell: at(C(v.gate), R(0)), side, rect: span(0, v.wide - 1, 0, rows.length - 1), fields: v.fields.map(([a, b]) => span(0, v.wide - 1, a, b)), pass: span(0, v.wide - 1, ...v.pass) }, open, rock, bridge: part(v.bridge), bog: part(v.bog) };
}
/** Wo eine Mauerreihe in dieser Zeile eine Lücke lassen kann: das äusserste Feld links und rechts, durch das man noch in beide Nachbarzeilen kommt. */
export function ends(m: GameMap, gate: number, row: number): [left: number, right: number] {
  const [c0, , c1] = m.gates[gate].rect, l: number[] = []; for (let c = c0; c <= c1; c++) if (![-1, 0, 1].some(d => m.base[at(c, row + d)] ?? 1)) l.push(c); return [l[0] ?? c0, l[l.length - 1] ?? c1];
}
/** Was eine Karte ausser Bahnen und gemeinsamem Feld noch haben kann. */
interface Extra { ridge?: Rect[]; rocks?: Rect[]; bogs?: Rect[]; streams?: Line[]; wild?: boolean; town?: Town }
function make(id: number, lanes: Lane[], yard: Rect[], well: [number, number], { ridge = [], rocks = [], bogs = [], streams = [], wild = false, town }: Extra): GameMap {
  const ISLE = town ? 4.2 : 2.7, MOAT = ISLE + 1.7;
  const base = new Uint8Array(W * H).fill(1), keep = new Uint8Array(W * H), high = new Uint8Array(W * H), mud = new Uint8Array(W * H), zone = new Int8Array(W * H).fill(VOID), [wc, wr] = well, own = lanes.length > 1;
  const each = ([c0, r0, c1, r1]: Rect, f: (cell: number, c: number, r: number) => void) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) f(at(c, r), c, r); };
  lanes.forEach(({ gate, open, rock }, i) => { for (const r of open) each(r, c => { base[c] = 0; zone[c] = own ? i : SHARED; }); for (const r of rock) each(r, c => { high[c] = 1; zone[c] = own ? i : SHARED; }); keep[gate.cell] = 1; });
  // Quelle auf der Insel, Graben ringsum, eine Brücke von jeder Seite, von der jemand kommt
  for (const y of yard) each(y, (cell, c, r) => { const d = Math.hypot(c - wc, r - wr); if (d > ISLE && d <= MOAT) return; base[cell] = 0; zone[cell] = SHARED; if (Math.max(Math.abs(c - wc), Math.abs(r - wr)) <= 1) keep[cell] = 1;
    if (town && d <= ISLE) { keep[cell] = 1; if (Math.abs(c - wc) > 1) base[cell] = 1; } });                          // in der Altstadt führt nur die Marktgasse zur Kirche
  const sides = [...new Set(lanes.map(l => l.gate.side))], bridges = sides.map((s): Rect => (s < 0 ? [wc - 1, wr - Math.floor(MOAT), wc + 1, wr - Math.ceil(ISLE)] : [wc - 1, wr + Math.ceil(ISLE), wc + 1, wr + Math.floor(MOAT)])); for (const b of bridges) each(b, c => { base[c] = 0; keep[c] = 1; zone[c] = SHARED; });
  // Gelände: Felsen im gemeinsamen Feld, Sumpf vor der Quelle und auf dem Grund einer geraden Schlucht
  bogs = [...bogs, ...lanes.flatMap(l => (l.bog ? [l.bog] : []))]; if (!wild) bogs = [...bogs, ...lanes.map(({ gate: { pass: [c0, r0, c1, r1] } }): Rect => [c0, r0 + 1, c1, r1 - 1])]; for (const r of rocks) each(r, c => { base[c] = high[c] = 1; zone[c] = SHARED; }); for (const q of bogs) each(q, (cell, c, r) => { const [c0, r0, c1, r1] = q, far = ((2 * c - c0 - c1) / (c1 - c0 + 1)) ** 2 + ((2 * r - r0 - r1) / (r1 - r0 + 1)) ** 2; if (!base[cell] && (!wild || far < 1.05)) mud[cell] = 1; });
  // Durch einen Bach in der Landschaft kommt nur, wer die Brücke nimmt. In der Stadt fliesst er nur im gemeinsamen Feld offen und ist dort eine Furt: Man watet durch, aber niemand baut darin
  const crossings = lanes.flatMap(l => (l.bridge ? [l.bridge] : [])); for (const b of crossings) each(b, c => { keep[c] = 1; });
  for (const s of streams) { const p = bend(s); each([0, 0, W - 1, H - 1], (cell, c, r) => { if (!base[cell] && !keep[cell] && (wild || zone[cell] === SHARED) && p.some(([x, y]) => (x - c) ** 2 + (y - r) ** 2 < 0.8)) { if (wild) { base[cell] = 1; zone[cell] = VOID; } else mud[cell] = keep[cell] = 1; } }); }
  const rects = [...lanes.flatMap(l => l.open), ...yard], all = [...lanes.map(l => l.gate.rect), ...yard, ...ridge], rect: Rect = [Math.min(...all.map(r => r[0])), Math.min(...all.map(r => r[1])), Math.max(...all.map(r => r[2])), Math.max(...all.map(r => r[3]))];
  return { id, rect, rects, gates: lanes.map(l => l.gate), exit: at(wc, wr), well, ledges: [...lanes.flatMap(l => l.rock), ...rocks], ridge, bogs, bridges, crossings, sides, base, keep, high, mud, zone, isle: ISLE, moat: MOAT, streams, wild, town: town ?? null };
}
/** Zieht eine weiche Linie durch die Punkte eines Bachs. */
export function bend(l: [number, number][], n = 8): [number, number][] {
  const out: [number, number][] = [], at = (i: number) => l[Math.max(0, Math.min(l.length - 1, i))];
  for (let i = 0; i < l.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([q(0), q(1)]); }
  out.push(l[l.length - 1]); return out;
}
/** Rechteck um eine Mitte, `a` Spalten und `b` Zeilen nach jeder Seite. */
const box = (c: number, r: number, a: number, b: number): Rect => [c - a, r - b, c + a, r + b];
/** Ein Felsen mit abgeschlagenen Ecken, drei mal drei Felder. */
const crag = (c: number, r: number): Rect[] => [[c - 1, r - 1, c, r - 1], [c - 1, r, c + 1, r], [c, r + 1, c + 1, r + 1]];
const RIDGE = 3, STEP = WIDE + RIDGE, MIDDLE = STEP / 2;
/** Karte für zwei bis acht Bahnen: `left` kommen von links, `right` von rechts. Die Seite mit weniger Bahnen steht in der Mitte. */
function camp(left: number, right: number): GameMap {
  const wide = Math.max(left, right) * STEP - RIDGE, cols = (n: number) => Array.from({ length: n }, (_, i) => (wide - (n * STEP - RIDGE)) / 2 + i * STEP), L = cols(left), R = cols(right);
  const wc = wide >> 1, wr = H >> 1, sides = [left ? -1 : 0, right ? 1 : 0].filter(Boolean), ridge = [...L.slice(1).map((c): Rect => [c - RIDGE, 0, c - 1, LONG - 1]), ...R.slice(1).map((c): Rect => [c - RIDGE, H - LONG, c - 1, H - 1])];
  // Das gemeinsame Feld reicht mal weiter, mal weniger weit hinaus. Zwischen zwei Tälern ragt der Grat ein Stück hinein.
  const nib = (r: number, k: number) => Math.round(1.2 + Math.sin(r * 0.8 + k) * 1.1 + Math.sin(r * 0.37 + k * 2) * 0.7), yard: Rect[] = [], spur = (c: number, r: number) => { const near = (l: number[], d: number) => l.slice(1).some(q => Math.abs(c - (q - 2)) + d <= 1); return near(L, r - LONG) || near(R, LONG + YARD - 1 - r); };
  for (let r = LONG; r < LONG + YARD; r++) for (let c = Math.max(0, nib(r, 1)), from = c, end = wide - 1 - Math.max(0, nib(r, 4)); c <= end + 1; c++) if (c > end || spur(c, r)) { if (c > from) yard.push([from, r, c - 1, r]); from = c + 1; }
  // Quer durch die Täler jeder Seite fliesst ein Bach, ein dritter kommt von der Quelle
  const across = (l: number[], r: number): Line[] => (l.length ? [[[-22, r - 5], [-10, r + 1.5], [-3, r + 0.4], ...l.map((c, i): Line => [[c + 3, r - 0.3], [c + 9, r + 0.3], [c + 13, r + (i % 2 ? 1.9 : -1.7)]]).flat().slice(0, -1), [wide + 3, r - 0.5], [wide + 6, r + 1]]] : []);
  return make(left + right, [...L.map((c, i) => valley(SEITENTAL, c, -1, i % 2 > 0)), ...R.map((c, i) => valley(SEITENTAL, c, 1, i % 2 < 1))], yard, [wc, wr], { wild: true, ridge, rocks: [-1, 1].flatMap(a => [-1, 1].flatMap(b => crag(wc + a * 8, wr + b * 6))), bogs: sides.map(b => box(wc, wr + b * 7, 3, 1)),
    streams: [...across(L, 10.5), ...across(R, H - 11.5), [[wc + 4.2, wr + 0.6], [wc + 6, wr + 1.2], [(wc + wide) / 2 + 2, wr - 0.8], [wide - 2, wr + 0.7], [wide + 2, wr], [wide + 6, wr + 0.8]]] });
}
/**
 * Winterthur, schematisch und nach Norden ausgerichtet: Links liegen Veltheim, Wülflingen und Töss, rechts Oberwinterthur, Seen und Mattenbach, in der Mitte die Altstadt.
 * Die Eulach fliesst von Osten her durch den Stadtgraben und weiter nach Westen in die Töss. Alle sechs Bahnen gibt es immer, auch wenn weniger Leute spielen.
 * Die Reihenfolge der Tore entscheidet, wer wo anfängt und welches Tor als nächstes aufgeht.
 */
function winterthur(id: number): GameMap {
  const [n, m, s] = [0, STEP, STEP * 2], end = s + WIDE - 1, wc = end >> 1, wr = H >> 1, a = LONG - 1, b = H - LONG;
  const peaks = [{ name: 'Wolfensberg', rect: box(8, wr - 5, 1, 1) }, { name: 'Goldenberg', rect: box(5, wr + 5, 1, 2) }, { name: 'Brühlberg', rect: box(38, wr - 3, 2, 1) }, { name: 'Heiligberg', rect: box(33, wr + 6, 1, 1) }];
  return make(id, [lane(s, -1), lane(n, 1), lane(m, -1), lane(m, 1), lane(n, -1), lane(s, 1)], [[0, LONG, end, LONG + YARD - 1]], [wc, wr], { ridge: [[m - RIDGE, 0, m - 1, a], [s - RIDGE, b, s - 1, H - 1]], rocks: peaks.map(p => p.rect), town: {
    name: 'Winterthur', gates: ['Töss', 'Oberwinterthur', 'Wülflingen', 'Seen', 'Veltheim', 'Mattenbach'], peaks, strips: [[s - RIDGE, 0, s - 1, a], [m - RIDGE, b, m - 1, H - 1]] },
    streams: [[[14, 112], [13, 90], [14.4, 72], [14, 66], [14.2, 58], [13.7, 50], [14, 45], [15.2, 42], [17, 39.6], [18.6, 37.6]], [[25.4, 28.6], [27, 26.6], [29, 24.4], [30, 21.5], [30.3, 14], [29.7, 6], [30, 0], [31.5, -5], [37, -9], [47, -12], [60, -14]]],
  });
}
/** Karte für eine Person: ein Tal, das sich um Bach und Felsen windet. */
function meadow(): GameMap {
  const o = MIDDLE, y = 28, spans = [[1, 15], [0, 16], [0, 16], [0, 15], [1, 16], [1, 16], [0, 16], [0, 16], [0, 16], [1, 15], [1, 16], [2, 15], [3, 14], [4, 13], [5, 12]], put = (l: Rect[]) => l.map(([a, b, c, d]): Rect => [a + o, b, c + o, d]);
  return make(1, [valley(TAL, o, -1)], spans.map(([a, b], i): Rect => [a + o, y + i, b + o, y + i]), [o + 8, y + 9], { wild: true, rocks: put([...crag(2, y + 4), ...crag(14, y + 5)]), bogs: put([box(8, y + 2, 2, 1)]),
    streams: [[[o - 14, 18], [o - 8, 14], [o - 3, 14.2], [o + 1, 11.4], [o + 4.5, 11.1], [o + 8, 11.7], [o + 11, 11.5], [o + 14.5, 11.3], [o + 18, 12.6], [o + 21, 11.5]], [[o + 12, y + 10.6], [o + 14, y + 11.4], [o + 17, y + 10.8], [o + 21, y + 11.6]]] });
}
/** Tore, die später aufgehen, wenn `own` die Tore der Mitspielenden sind. Zuerst jene auf einer Seite, die schon jemand hütet: Sie führen über dieselbe Brücke. */
export const laterGates = (m: GameMap, own: number[]) => { const near = (i: number) => own.some(o => m.gates[o]?.side === m.gates[i].side); return m.gates.map((_, i) => i).filter(i => !own.includes(i)).sort((a, b) => +near(b) - +near(a) || a - b); };
/** Nummer der Winterthurer Karte. */
export const TOWN = 9;
/** MAPS[n] ist die Karte für n Personen, MAPS[TOWN] die Stadt für alle. Zwischen zwei Bahnen liegt ein mindestens drei Felder breiter Grat. */
export const MAPS: GameMap[] = [meadow(), meadow(), camp(2, 0), camp(2, 1), camp(2, 2), camp(3, 2), camp(3, 3), camp(4, 3), camp(4, 4), winterthur(TOWN)];
/** Darf diese Person hier bauen? Eigene Bahn und gemeinsames Feld ja. Bahnen von Leuten, die weg sind, stehen allen offen. Wer keine Bahn hat, hilft überall. */
export const mayBuild = (m: GameMap, cell: number, slot: number, online: (slot: number) => boolean) => { const z = m.zone[cell]; return z === SHARED || z === slot || (z >= 0 && (slot >= m.gates.length || !online(z))); };
/** Feld der Einzelkarte, gezählt ab ihrer Ecke. */
export const solo = (c: number, r: number) => at(c + MIDDLE, r);
