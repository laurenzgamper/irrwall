// Spielt die Spielstände gleichmässig ab. Sie kommen unregelmässig an, weil der Browser Timer verschiebt
// und das Netz mal stockt. Darum zählt die Spielzeit im Stand und nicht, wann er eintrifft.
import { TICK } from '../shared/config.ts';

/** Zwei Stände und wie weit das Bild dazwischen liegt, von 0 bis 1. */
export interface Between<T> { a: T; b: T; f: number }
const KEEP = 24, MOST = 0.3, JUMP = 0.5;      // so viele Stände, höchster Rückstand und ab wann es springt, in Sekunden

export class Playback<T> {
  private list: { at: number; v: T }[] = [];
  /** Geschätzte Spielzeit beim Absender und die Spielzeit, die gerade zu sehen ist. */
  private now = 0; private head = 0;
  /** So lange lag zuletzt höchstens zwischen zwei Ständen, in echten Sekunden. So viel Rückstand braucht das Bild, damit es nie warten muss. */
  private gap = 0.1;

  clear() { this.list = []; }
  /** Ein neuer Stand. `tick` ist sein Rechenschritt, `rate` das Tempo der Welle. */
  push(tick: number, v: T, rate: number) {
    const at = tick * TICK, last = this.list.at(-1);
    if (!last || at < last.at) { this.list = [{ at, v }]; this.now = this.head = at; return; }
    // Derselbe Schritt noch einmal: Jemand hat gebaut, oder das Spiel ist angehalten.
    if (at === last.at) { last.v = v; this.now = Math.min(this.now, at + 0.15 * rate); return; }
    this.gap = Math.min(MOST, Math.max(this.gap * 0.998, (this.now - last.at) / rate));
    this.now = Math.abs(at - this.now) > JUMP * rate ? at : this.now + (at - this.now) * 0.1;
    this.list.push({ at, v }); if (this.list.length > KEEP) this.list.shift();
  }
  /** Rückt um ein Bild von `dt` Sekunden vor. Abweichungen holt es sanft auf, nur nach einer langen Lücke springt es. */
  step(dt: number, rate: number): Between<T> | null {
    if (!this.list.length) return null;
    const g = dt * rate; this.now += g; const off = this.now - (this.gap + 0.02) * rate - this.head - g;
    this.head += Math.abs(off) > 2 * JUMP * rate ? off + g : g * (1 + Math.max(-0.3, Math.min(0.3, (off / rate) * 2)));
    this.head = Math.min(this.list.at(-1)!.at, Math.max(this.list[0].at, this.head));
    let i = this.list.length - 1; while (i > 0 && this.list[i].at > this.head) i--;
    const a = this.list[i], b = this.list[i + 1] ?? a; return { a: a.v, b: b.v, f: b.at > a.at ? (this.head - a.at) / (b.at - a.at) : 1 };
  }
}
