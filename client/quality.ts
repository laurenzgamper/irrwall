// Misst die Bildrate und wählt die Grafikstufe. Keine Grafik hier drin, damit sich das testen lässt.
export interface Level {
  name: string; dpr: number; msaa: number;      // höchste Pixeldichte, Kantenglättung
  shadow: number; every: number;                // Schattenauflösung (0 = keine), jedes wievielte Bild sie neu entstehen
  bloom: boolean; keep: number;                 // Leuchten, Anteil der Funken, Splitter und Rauchwolken
  lights: number; grass: boolean;               // bewegte Lichter, Grasbüschel
  fine: number;                                 // feinste Stufe der Figuren: 0 grob, 1 fein, 2 sehr fein, 3 extrem
}
export const LEVELS: Level[] = [
  { name: 'Minimal', dpr: 0.6,  msaa: 0, shadow: 0,    every: 0, bloom: false, keep: 0.12, lights: 0, grass: false, fine: 0 },
  { name: 'Niedrig', dpr: 0.8,  msaa: 0, shadow: 1024, every: 3, bloom: false, keep: 0.28, lights: 0, grass: false, fine: 0 },
  { name: 'Mittel',  dpr: 1,    msaa: 0, shadow: 1024, every: 2, bloom: true,  keep: 0.5,  lights: 1, grass: true, fine: 1 },
  { name: 'Hoch',    dpr: 1.25, msaa: 2, shadow: 2048, every: 2, bloom: true,  keep: 0.8,  lights: 2, grass: true, fine: 2 },
  { name: 'Voll',    dpr: 2,    msaa: 4, shadow: 2048, every: 1, bloom: true,  keep: 1,    lights: 3, grass: true, fine: 3 },
];
const LOW = 48, VERY_LOW = 24, GOOD = 56;       // Bilder pro Sekunde
const START = 1, MENU = 2, NONE = 5;            // erste Stufe auf einem neuen Gerät, höchste ohne Beweis in einer Welle, «keine Grenze bekannt»
export type Why = 'down' | 'up' | 'back' | 'hand' | 'start';

/** Beginnt tief und steigt, solange es flüssig bleibt. Was das Gerät schafft, merkt es sich über `memory`. */
export class Governor {
  level: number; auto = true; fps = 60; worst = 0;            // worst: langsamstes Bild der letzten Sekunde in ms
  play = false; busy = false;                                 // play: Eine Welle läuft. busy: Die nächste Stufe wird noch vorbereitet.
  hist: number[] = []; onChange: (level: number, why: Why) => void = () => {}; onKeep: (memory: string) => void = () => {};
  private time = 0; private frames = 0; private list: number[] = []; private slowest = 0; private settle = 3; private bad = 0; private good = 0; private age = 0;
  private since = 999; private first = -1; private before = 0; private fails = 0; private judge = false; private cap = 60; private best = 0; private flat = 0;
  private safe: number; private wall = NONE; private tries = 0; private kept = '';      // safe: lief in einer Welle flüssig. wall: Stufe, die zuletzt zu viel war. tries: wie oft
  constructor(memory = '', level?: number) {
    const m = /^([0-4]):([1-5]):(\d)$/.exec(memory); if (m) { this.wall = +m[2]; this.tries = +m[3]; this.kept = memory; }
    this.level = this.safe = level ?? (m ? +m[1] : START);
  }
  get memory() { return `${this.safe}:${this.wall}:${this.tries}`; }

  /** Beim Laden stockt es kurz. So viele Sekunden lang zählt nichts. */
  rest(secs: number) { this.settle = Math.max(this.settle, secs); this.bad = this.good = 0; }
  /** Die Partie beginnt. Wellen brauchen mehr als das Menü, darum gilt nur, was sich schon in einer Welle bewährt hat. */
  enter() { const l = Math.max(this.safe, MENU); if (this.auto && this.level > l) this.go(l, 'start'); this.rest(6); }
  /** Dauer jedes gezeichneten Bildes in Millisekunden. */
  push(ms: number) {
    if (ms > 1000 || ms <= 0) { this.time = this.frames = this.slowest = 0; this.list = []; this.settle = Math.max(this.settle, 1); return; }   // Tab war im Hintergrund
    this.time += ms; this.frames++; this.list.push(ms); this.slowest = Math.max(this.slowest, ms); if (this.time < 1000) return;
    // Einzelne Hänger, etwa beim Bau eines Modells, sind kein Zeichen für eine schwache Grafikkarte. Darum zählen die langsamsten zehn Prozent nicht mit.
    const l = this.list.sort((a, b) => a - b).slice(0, Math.max(1, Math.ceil(this.list.length * 0.9))); this.fps = (l.length * 1000) / l.reduce((a, b) => a + b, 0); this.worst = this.slowest; this.time = this.frames = this.slowest = 0; this.list = [];
    this.hist.push(this.fps); if (this.hist.length > 60) this.hist.shift();
    this.age++; this.since++; if (this.busy) return; if (this.settle > 0) { this.settle--; return; } if (this.auto) { this.think(); this.keep(); }
  }
  private think() {
    const f = this.fps; this.best = Math.max(this.best, f); if (f > this.cap * 1.1) this.cap = Math.min(60, f);
    if (this.judge) {
      // Hat die letzte Senkung etwas gebracht? Wenn nicht, ist die Grafik nicht schuld, etwa bei einem Bildschirm mit 30 Hz. Dann gilt diese Bildrate als flüssig.
      this.judge = false; this.fails = f < this.before * 1.08 ? this.fails + 1 : 0;
      if (this.first >= 0 && f >= VERY_LOW && (this.fails >= 2 || (this.fails && this.level === 0))) { const b = this.first; this.first = -1; this.fails = this.tries = 0; this.wall = NONE; this.cap = Math.min(60, f); this.safe = Math.max(this.safe, b); return this.go(b, 'back'); }
    }
    // Acht Sekunden gleichmässig knapp unter dem Ziel und nie schneller: Mehr zeigt der Bildschirm nicht, etwa bei 50 Hz.
    this.flat = f >= LOW && f < GOOD && f > this.best * 0.95 ? this.flat + 1 : 0; if (this.flat >= 8) this.cap = f;
    const k = this.cap / 60, up = this.best > 80 ? 72 : GOOD * k;      // Zeigt der Bildschirm mehr als 60 Bilder, sieht man, ob noch Luft ist.
    if (f < LOW * k) { this.bad++; this.good = 0; } else { this.bad = 0; this.good = f >= up ? this.good + 1 : 0; if (this.good > 3) this.first = -1; }
    if (this.level > 0 && (this.bad >= 2 || f < VERY_LOW * k)) {
      const probe = this.since < 20, l = probe ? this.level - 1 : Math.max(0, this.level - (f < VERY_LOW * k ? 2 : 1));      // kurz nach dem Anheben: zurück zur Stufe, die eben noch lief
      this.tries = this.wall === this.level ? Math.min(6, this.tries + 1) : probe || this.age > 20 ? 2 : 0; this.wall = this.level;
      if (this.first < 0) this.first = this.level; this.before = f; this.judge = true; this.since = 999; this.safe = Math.min(this.safe, l); return this.go(l, probe ? 'back' : 'down');
    }
    if (this.good >= 15) this.safe = Math.max(this.safe, this.play ? this.level : Math.min(this.level, MENU));
    if (this.good >= 300 && this.level >= this.wall) { this.wall = NONE; this.tries = 0; }
    // Drei gute Sekunden genügen. Was schon einmal zu viel war, kommt erst nach einer langen Pause wieder dran, nach jedem Fehlschlag doppelt so spät.
    if (this.level < LEVELS.length - 1 && this.good >= (this.level + 1 >= this.wall ? 30 * 2 ** this.tries : 3)) { this.since = 0; this.go(this.level + 1, 'up'); }
  }
  private keep() { const m = this.memory; if (m !== this.kept) this.onKeep(this.kept = m); }
  private go(level: number, why: Why) { this.bad = this.good = 0; this.settle = 2; if (level === this.level) return; this.level = level; this.onChange(level, why); }
  /** Von Hand wählen, oder mit -1 zurück zur Automatik. */
  choose(level: number) { this.auto = level < 0; this.first = -1; this.fails = this.tries = 0; this.wall = NONE; this.cap = 60; this.judge = false; this.since = 999; if (level >= 0) this.go(level, 'hand'); }
}
