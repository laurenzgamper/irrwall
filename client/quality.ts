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

export class Governor {
  level: number; auto = true; fps = 60; worst = 0;            // worst: langsamstes Bild der letzten Sekunde in ms
  hist: number[] = []; onChange: (level: number, why: 'down' | 'up' | 'back' | 'hand') => void = () => {};
  private time = 0; private frames = 0; private list: number[] = []; private slowest = 0; private settle = 3; private bad = 0; private good = 0;
  private wait = 10; private since = 999; private first = -1; private before = 0; private fails = 0; private hold = 0; private judge = false;
  constructor(level = 3) { this.level = level; }

  /** Dauer jedes gezeichneten Bildes in Millisekunden. */
  /** Beim Laden stockt es kurz. So viele Sekunden lang zählt nichts. */
  rest(secs: number) { this.settle = Math.max(this.settle, secs); this.bad = this.good = 0; }
  push(ms: number) {
    if (ms > 1000 || ms <= 0) { this.time = this.frames = this.slowest = 0; this.list = []; this.settle = Math.max(this.settle, 1); return; }   // Tab war im Hintergrund
    this.time += ms; this.frames++; this.list.push(ms); this.slowest = Math.max(this.slowest, ms); if (this.time < 1000) return;
    // Einzelne Hänger, etwa beim Bau eines Modells, sind kein Zeichen für eine schwache Grafikkarte. Darum zählen die langsamsten zehn Prozent nicht mit.
    const l = this.list.sort((a, b) => a - b).slice(0, Math.max(1, Math.ceil(this.list.length * 0.9))); this.fps = (l.length * 1000) / l.reduce((a, b) => a + b, 0); this.worst = this.slowest; this.time = this.frames = this.slowest = 0; this.list = [];
    this.hist.push(this.fps); if (this.hist.length > 60) this.hist.shift();
    this.since++; if (this.hold > 0) this.hold--; if (this.settle > 0) { this.settle--; return; } if (this.auto) this.think();
  }
  private think() {
    const f = this.fps;
    if (this.judge) {
      // Hat die letzte Senkung etwas gebracht? Zweimal nichts heisst: Die Grafik ist nicht schuld, etwa bei einem Bildschirm mit 30 Hz.
      this.judge = false; this.fails = f < this.before * 1.08 ? this.fails + 1 : 0;
      if (this.fails >= 2 && this.first >= 0) { const b = this.first; this.first = -1; this.fails = 0; this.hold = 90; return this.go(b, 'back'); }
    }
    if (f < LOW) { this.bad++; this.good = 0; } else { this.bad = 0; this.good = f >= GOOD ? this.good + 1 : 0; if (this.good > 3) this.first = -1; }
    if (this.level > 0 && this.hold === 0 && (this.bad >= 2 || f < VERY_LOW)) {
      if (this.since < 20) this.wait = Math.min(300, this.wait * 3);        // kurz nach dem Anheben eingebrochen: länger warten bis zum nächsten Versuch
      if (this.first < 0) this.first = this.level; this.before = f; this.judge = true; this.since = 999; this.go(Math.max(0, this.level - (f < VERY_LOW ? 2 : 1)), 'down');
    } else if (this.level < LEVELS.length - 1 && this.good >= this.wait) { this.since = 0; this.go(this.level + 1, 'up'); }
  }
  private go(level: number, why: 'down' | 'up' | 'back' | 'hand') { this.bad = this.good = 0; this.settle = 2; if (level === this.level) return; this.level = level; this.onChange(level, why); }
  /** Von Hand wählen, oder mit -1 zurück zur Automatik. */
  choose(level: number) { this.auto = level < 0; this.first = -1; this.fails = 0; this.hold = 0; this.judge = false; this.wait = 10; this.since = 999; if (level >= 0) this.go(level, 'hand'); }
}
