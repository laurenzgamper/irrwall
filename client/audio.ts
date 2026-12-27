// Klang: alles entsteht im Browser aus Schwingungen und Rauschen, keine Aufnahmen.
// Musik: Naturklänge und ein Leitinstrument je Volk. Tempo und Dichte folgen der Welle:
// ruhig beim Bauen, schneller kurz vor der Welle, treibend im Kampf, danach Aufatmen.
// Alle Funktionen bekommen ihre Zeit übergeben, deshalb lässt sich alles auch offline rendern.
import { UNITS } from '../shared/config.ts';
import type { FolkKind } from '../shared/config.ts';

export interface Mood { phase: 'menu' | 'build' | 'wave' | 'won' | 'lost'; left: number; wave: number; boss: boolean; crowd: number; race: number }
type Out = AudioNode; type Fx = (s: Sound, t: number, lv: number, o: Out) => void;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12), rr = (a: number, b: number) => a + Math.random() * (b - a), pick = <T>(a: readonly T[]) => a[(Math.random() * a.length) | 0], mix = (a: number, b: number, k: number) => a + (b - a) * Math.max(0, Math.min(1, k));

export class Sound {
  ctx: BaseAudioContext; music: GainNode; sfx: GainNode; speech: GainNode; mood: Mood = { phase: 'menu', left: 99, wave: 1, boss: false, crowd: 0, race: 1 };
  bpm = 70; heat = 0.15;                                 // heat: 0 ruhig, 1 volle Schlacht
  private out: GainNode; private room: GainNode; private wind: GainNode; private brook: GainNode; private hiss: AudioBuffer; private step = 0; private at = 0; private motif: number[] = []; private last = new Map<string, number>(); private recent: number[] = []; private room2!: BiquadFilterNode; private busy = 0; private busyAt = 0;
  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx; const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.knee.value = 10; lim.ratio.value = 8; lim.attack.value = 0.004; lim.release.value = 0.2; const end = gain(0.82, ctx.destination); lim.connect(end); this.out = gain(1, lim); 
    // Die Musik macht im Kampf in den Mitten Platz, die Geräusche haben ihren eigenen Begrenzer. So bleibt beides auseinander.
    this.room2 = ctx.createBiquadFilter(); this.room2.type = 'peaking'; this.room2.frequency.value = 1500; this.room2.Q.value = 0.5; this.room2.gain.value = 0; this.room2.connect(this.out); this.music = gain(0.55, this.room2);
    const tame = ctx.createDynamicsCompressor(); tame.threshold.value = -24; tame.knee.value = 12; tame.ratio.value = 5; tame.attack.value = 0.005; tame.release.value = 0.14; tame.connect(this.out); this.sfx = gain(0.7, tame);
    this.speech = gain(1, this.out);
    this.hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = this.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // Hall aus abklingendem Rauschen
    const conv = ctx.createConvolver(), n = Math.floor(ctx.sampleRate * 2.1), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const x = (Math.random() * 2 - 1) * (1 - i / n) ** 2.6; y += (x - y) * (0.55 - 0.4 * (i / n)); d[i] = y; } } conv.buffer = ir; this.room = gain(0.5, conv); conv.connect(gain(0.6, this.out));
    this.wind = this.bed(420, 0.6, 0.11); this.brook = this.bed(1900, 0.5, 0.05); this.at = ctx.currentTime + 0.1;
  }
  /** Dauerrauschen mit langsamem Auf und Ab: Wind und Bach. */
  private bed(f: number, q: number, wobble: number) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), a = c.createGain(); s.buffer = this.hiss; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; l.frequency.value = wobble; a.gain.value = f * 0.35; l.connect(a).connect(b.frequency); s.connect(b).connect(g).connect(this.music); s.start(); l.start(); return g; }

  // ---------- Klangbausteine ----------
  private env(t: number, a: number, d: number, peak: number, o: Out, wet = 0) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(o); if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; g.connect(w).connect(this.room); } return g; }
  tone(o: Out, t: number, type: OscillatorType, f0: number, f1: number, d: number, peak: number, a = 0.004, wet = 0) { const s = this.ctx.createOscillator(); s.type = type; s.frequency.setValueAtTime(f0, t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d); s.connect(this.env(t, a, d, peak, o, wet)); s.start(t); s.stop(t + a + d + 0.05); }
  noise(o: Out, t: number, type: BiquadFilterType, f0: number, f1: number, q: number, d: number, peak: number, a = 0.003, wet = 0) { const s = this.ctx.createBufferSource(), b = this.ctx.createBiquadFilter(); s.buffer = this.hiss; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + d); s.connect(b).connect(this.env(t, a, d, peak, o, wet)); s.start(t, Math.random() * 1.9); s.stop(t + a + d + 0.05); }
  thud(o: Out, t: number, f: number, peak: number, d = 0.28) { this.tone(o, t, 'sine', f * 2.4, f, d, peak, 0.002); this.noise(o, t, 'lowpass', 900, 160, 0.7, 0.06, peak * 0.5); }
  metal(o: Out, t: number, f: number, peak: number, d = 0.5, wet = 0.3) { [1, 2.41, 3.93, 5.37, 7.1].forEach((k, i) => this.tone(o, t, i % 2 ? 'square' : 'sine', f * k, f * k * 0.998, d / (1 + i * 0.6), (peak * (i % 2 ? 0.25 : 1)) / (1 + i * 1.3), 0.001, wet)); }
  bell(o: Out, t: number, f: number, peak: number, d = 1.6, wet = 0.6) { [1, 2.76, 5.4].forEach((k, i) => this.tone(o, t, 'sine', f * k, f * k, d / (1 + i * 1.4), peak / (1 + i * 2.2), 0.002, wet)); }
  pluck(o: Out, t: number, f: number, peak: number, d = 0.7, wet = 0.35) { this.tone(o, t, 'sine', f, f, d, peak, 0.002, wet); this.tone(o, t, 'triangle', f * 3.01, f * 3, d * 0.22, peak * 0.3, 0.001); this.noise(o, t, 'bandpass', 2600, 1800, 2, 0.02, peak * 0.35); }
  flute(o: Out, t: number, f: number, d: number, peak: number) { const s = this.ctx.createOscillator(), v = this.ctx.createOscillator(), a = this.ctx.createGain(); s.type = 'triangle'; s.frequency.setValueAtTime(f * 0.985, t); s.frequency.linearRampToValueAtTime(f, t + 0.09); v.frequency.value = 5.1; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(f * 0.009, t + 0.35); v.connect(a).connect(s.frequency); s.connect(this.env(t, 0.07, d, peak, o, 0.7)); s.start(t); v.start(t); s.stop(t + d + 0.2); v.stop(t + d + 0.2); this.noise(o, t, 'bandpass', f * 2, f * 2, 3, d * 0.5, peak * 0.22, 0.05, 0.2); }
  bow(o: Out, t: number, f: number, d: number, peak: number, bright = 900, a = 0.05) { for (const k of [-5, 5]) { const s = this.ctx.createOscillator(), b = this.ctx.createBiquadFilter(); s.type = 'sawtooth'; s.frequency.value = f; s.detune.value = k; b.type = 'lowpass'; b.frequency.setValueAtTime(bright * 0.5, t); b.frequency.linearRampToValueAtTime(bright, t + a + d * 0.2); b.frequency.exponentialRampToValueAtTime(bright * 0.35, t + a + d); b.Q.value = 0.8; s.connect(b).connect(this.env(t, a, d, peak * 0.5, o, 0.25)); s.start(t); s.stop(t + a + d + 0.06); } }
  /** Weiche Fläche, die steht und ausklingt. */
  pad(o: Out, t: number, f: number, d: number, peak: number) { const g = this.ctx.createGain(), b = this.ctx.createBiquadFilter(), w = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + d * 0.22); g.gain.setValueAtTime(peak, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d * 1.25); b.type = 'lowpass'; b.Q.value = 0.4; b.frequency.setValueAtTime(420, t); b.frequency.linearRampToValueAtTime(980, t + d * 0.5); b.frequency.linearRampToValueAtTime(380, t + d * 1.2); w.gain.value = 0.6; b.connect(g).connect(o); g.connect(w).connect(this.room); for (const k of [-7, 0, 6]) { const s = this.ctx.createOscillator(); s.type = k ? 'sawtooth' : 'triangle'; s.frequency.value = f; s.detune.value = k; s.connect(b); s.start(t); s.stop(t + d * 1.3); } }
  horn(o: Out, t: number, f: number, d: number, peak: number) { this.bow(o, t, f, d, peak, 700, 0.09); this.tone(o, t, 'triangle', f, f, d, peak * 0.6, 0.08, 0.6); }
  /** Knurren, Brüllen, Tröten: eine raue Stimme durch zwei Formanten. */
  voice(o: Out, t: number, f0: number, f1: number, d: number, peak: number, v1: number, v2: number) { const s = this.ctx.createOscillator(), m = this.ctx.createOscillator(), mg = this.ctx.createGain(), e = this.env(t, 0.05, d, peak, o, 0.4); s.type = 'sawtooth'; s.frequency.setValueAtTime(f0, t); s.frequency.linearRampToValueAtTime(f1, t + d); m.frequency.value = 27; mg.gain.value = f0 * 0.14; m.connect(mg).connect(s.frequency); for (const [f, q] of [[v1, 5], [v2, 7]]) { const b = this.ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(e); } s.start(t); m.start(t); s.stop(t + d + 0.1); m.stop(t + d + 0.1); }
  private bird(t: number) { const n = 2 + ((Math.random() * 4) | 0), f = rr(2300, 4200), p = this.pan(rr(-0.9, 0.9), this.music); for (let i = 0; i < n; i++) this.tone(p, t + i * rr(0.09, 0.15), 'sine', f * rr(0.9, 1.2), f * rr(0.8, 1.5), rr(0.05, 0.12), 0.035, 0.012, 0.9); }
  private pan(x: number, to: AudioNode) { if (!this.ctx.createStereoPanner) return to; const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, x)); p.connect(to); return p; }

  // ---------- Geräusche ----------
  /**
   * `x` von -1 (links) bis 1 (rechts), `vol` wie nah am Bild. Damit im Gedränge kein Klangbrei entsteht, gilt eine Rangfolge:
   * Könige und Spezialattacken kommen immer durch, gewöhnliche Angriffe leiser, seltener und höchstens drei auf einmal.
   */
  play(name: string, lv = 1, x = 0, t = this.ctx.currentTime, vol = 1) {
    const f = SOUNDS[name]; if (!f) return; const u = UNITS[name as FolkKind], rank = u ? u.rank : -1, big = name.startsWith('ult-') || rank === 5, [gap, loud] = big ? [0.05, 1] : u ? ([[0.5, 0.26], [0.3, 0.36], [0.2, 0.55], [0.24, 0.5], [0.24, 0.5], [0, 1], [0.9, 0.3]][rank] ?? [0.2, 0.5]) : name === 'tod' ? [0.16, 0.45] : name === 'knall' ? [0.14, 0.5] : [0.075, 1];
    if (t - (this.last.get(name) ?? -9) < gap) return; this.recent = this.recent.filter(q => t - q < 0.16); if (!big && u && this.recent.length >= 3) return; if (vol < 0.12) return;
    this.busy = Math.min(1, this.busy * Math.exp((this.busyAt - t) * 0.8) + (big ? 0.35 : u ? 0.07 : 0.02)); this.busyAt = t; this.last.set(name, t); if (u && !big) this.recent.push(t);
    const g = this.ctx.createGain(); g.gain.value = loud * vol * (big ? 1 : 1 - this.busy * 0.35); g.connect(this.pan(x, this.sfx)); f(this, t + 0.004, lv, g);
  }

  // ---------- Musik ----------
  /** Nach einem Hänger geht es im Takt weiter. Sonst erklängen alle verpassten Töne auf einmal. */
  catchUp(now: number) { if (this.at < now) this.at = now + 0.05; }
  /** Plant alles bis zur Zeit `until`. Live alle 50 ms aufrufen, offline mit Schritten. */
  pump(until: number) {
    const m = this.mood; while (this.at < until) {
      // Wohin die Reise geht
      const rush = m.phase === 'build' ? 1 - Math.min(1, Math.max(0, m.left - 1) / 13) : 0, tempo = m.phase === 'wave' ? 112 + m.wave * 1.3 + (m.boss ? 6 : 0) : m.phase === 'build' ? mix(68, 114, rush) : m.phase === 'menu' ? 74 : 62, heat = m.phase === 'wave' ? 0.68 + 0.22 * m.crowd + (m.boss ? 0.1 : 0) : m.phase === 'build' ? mix(0.1, 0.66, rush) : m.phase === 'menu' ? 0.2 : 0.05;
      this.bpm += (tempo - this.bpm) * (tempo > this.bpm ? 0.1 : 0.045); this.heat += (heat - this.heat) * (heat > this.heat ? 0.13 : 0.07);
      this.room2.gain.setTargetAtTime(-9 * Math.max(0, this.heat - 0.45) - 5 * this.busy, this.at, 0.3); const calm = 1 - this.heat, d = 60 / this.bpm / 4; this.wind.gain.setTargetAtTime(0.02 * calm + 0.005, this.at, 0.6); this.brook.gain.setTargetAtTime(0.012 * calm, this.at, 0.6); this.beat(this.step, this.at, d); this.step++; this.at += d;
    }
  }
  private beat(n: number, t: number, d: number) {
    const s = n % 16, bar = (n / 16) | 0, h = this.heat, o = this.music, fight = h > 0.45, root = (fight ? [38, 34, 36, 33] : [38, 36, 33, 31])[(fight ? bar : bar >> 1) % 4], chord = CHORDS[root], r = this.mood.race; if (s === 0 && bar % 4 === 0) this.motif = Array.from({ length: 8 }, () => pick(PENTA));
    // Fläche, je hitziger, desto leiser
    if (s === 0 && (fight || bar % 2 === 0)) for (const c of chord) this.pad(o, t, hz(c + (c < 55 ? 12 : 0)), d * (fight ? 16 : 32), 0.026 * (1.15 - h * 0.7));
    // Leitinstrument
    if (Math.random() < mix(s % 4 ? 0.26 : 0.6, s % 8 ? 0.06 : 0.3, h) && s % 2 === 0) { const f = hz(pick(chord) + 24 + (Math.random() < 0.3 ? 12 : 0)); LEAD[r](this, t, f, 0.095 * (1.1 - h * 0.35), o); }
    if (!fight && bar % 8 >= 4 && [0, 6, 10, 14].includes(s)) { const i = (bar % 2) * 4 + [0, 6, 10, 14].indexOf(s); if (Math.random() < 0.8) this.flute(o, t, hz(62 + this.motif[i % 8]), d * (s === 14 ? 7 : 5), 0.075 * (1 - h)); }
    if (s % 4 === 1 && Math.random() < (1 - h) * 0.16) this.bird(t);
    // Herzschlag, dann Trommeln
    if (h > 0.28 && (s === 0 || (s === 3 && h < 0.62))) this.thud(o, t, 52, 0.34 * h);
    if (h > 0.5) { if ('x..x..x.x.x..x..'[s] === 'x') this.thud(o, t, s % 8 ? 88 : 60, 0.15 * h * (s % 8 ? 0.8 : 1.3), 0.2); if (s % 4 === 2) this.noise(o, t, 'bandpass', 3800, 3000, 1.2, 0.05, 0.05 * h); if (s % 2 === 0) this.bow(o, t, hz(root + ([0, 0, 12, 0, 7, 0, 12, 10][s / 2] ?? 0)), d * 1.6, 0.2 * h, 900, 0.012); }
    if (h > 0.72) { this.noise(o, t, 'highpass', 6500, 7000, 0.7, 0.03, s % 4 ? 0.018 : 0.034); if (s % 2 && bar % 4 > 1) this.bow(o, t, hz(root + 24 + [7, 12, 15, 12, 7, 10, 12, 15][(s - 1) / 2]), d * 1.2, 0.06 * h, 1300, 0.008); if (s > 11 && bar % 4 === 3) this.thud(o, t, 130 - (s - 12) * 16, 0.26 * h, 0.18); }
    if (h > 0.8 && s === 0 && bar % 2 === 0 && (this.mood.boss || this.mood.wave > 9)) { this.horn(o, t, hz(root + 24), d * 10, 0.11); this.horn(o, t + d * 6, hz(root + 31), d * 8, 0.09); }
    // Wirbel in den letzten Sekunden vor der Welle
    if (this.mood.phase === 'build' && this.mood.left <= 4 && this.mood.left > 0) this.thud(o, t, 70 + s * 3, 0.07 + 0.05 * (4 - this.mood.left), 0.12);
  }
  /** Übergänge: Hornruf zur Welle, Aufatmen danach, Sieg, Niederlage. */
  turn(what: 'wave' | 'calm' | 'won' | 'lost', t = this.ctx.currentTime) {
    const o = this.music; if (what === 'wave') { this.horn(o, t, hz(50), 0.5, 0.26); this.horn(o, t + 0.34, hz(57), 1.3, 0.3); this.thud(o, t, 46, 0.7, 0.6); this.noise(o, t, 'bandpass', 200, 1400, 1.2, 1.1, 0.16, 0.5, 0.5); this.bpm = Math.max(this.bpm, 104); this.heat = Math.max(this.heat, 0.6); }
    if (what === 'calm') { [69, 72, 74, 77, 81].forEach((m, i) => { this.flute(o, t + 0.25 + i * 0.3, hz(m), i === 4 ? 2.6 : 0.55, 0.085); LEAD[this.mood.race](this, t + 0.25 + i * 0.3, hz(m - 12), 0.09, o); }); for (const c of CHORDS[38]) this.bow(o, t, hz(c + 12), 5, 0.06, 700, 0.8); this.bird(t + 1.9); this.bird(t + 2.7); this.heat = Math.min(this.heat, 0.4); }
    if (what === 'won') [[50, 0], [57, 0.22], [62, 0.44], [66, 0.66], [69, 0.88], [74, 1.2]].forEach(([m, q]) => { this.horn(o, t + q, hz(m), q > 1 ? 3 : 0.6, 0.2); this.bell(o, t + q, hz(m + 24), 0.07); });
    if (what === 'lost') [62, 60, 57, 53, 50].forEach((m, i) => { this.bow(o, t + i * 0.5, hz(m), 1.4, 0.2, 700, 0.1); this.bow(o, t + i * 0.5, hz(m - 12), 1.6, 0.18, 500, 0.1); });
  }
}
const CHORDS: Record<number, number[]> = { 38: [50, 57, 60, 65], 36: [48, 55, 62, 64], 33: [45, 52, 60, 67], 31: [43, 50, 57, 60], 34: [46, 53, 57, 62] }, PENTA = [0, 3, 5, 7, 10, 12, 15] as const;
/** Leitinstrument je Volk: Amboss-Hackbrett, Kalimba, Eisglocken, verstimmte Spieldose. */
const LEAD: ((s: Sound, t: number, f: number, v: number, o: Out) => void)[] = [
  (s, t, f, v, o) => { s.metal(o, t, f / 2, v * 0.8, 0.45, 0.4); s.tone(o, t, 'triangle', f / 2, f / 2, 0.5, v, 0.002, 0.3); },
  (s, t, f, v, o) => s.pluck(o, t, f / 2, v * 1.5, 0.8),
  (s, t, f, v, o) => s.bell(o, t, f, v * 0.8, 2.2, 0.8),
  (s, t, f, v, o) => { s.bell(o, t, f, v * 0.6, 0.9, 0.5); s.tone(o, t, 'sine', f * 1.014, f * 1.01, 0.8, v * 0.5, 0.003, 0.5); },
];

const fire: Fx = (s, t, l, o) => { s.noise(o, t, 'lowpass', 1700, 260, 0.8, 0.34 + l * 0.05, 0.3, 0.02, 0.2); s.noise(o, t + 0.03, 'bandpass', 3200, 1800, 4, 0.12, 0.08); }, boom = (s: Sound, t: number, o: Out, f: number, v: number, d = 0.7) => { s.tone(o, t, 'sine', f * 3, f, d, v, 0.003); s.noise(o, t, 'lowpass', 1400, 90, 0.6, d, v * 0.7, 0.004, 0.45); }, rattle = (s: Sound, t: number, o: Out, n: number, v: number) => { for (let i = 0; i < n; i++) s.tone(o, t + i * rr(0.025, 0.05), 'square', rr(900, 1700), rr(700, 1200), 0.03, v * rr(0.4, 1), 0.001, 0.15); }, crack = (s: Sound, t: number, o: Out, v: number) => { for (let i = 0; i < 4; i++) s.noise(o, t + i * rr(0.01, 0.035), 'highpass', rr(2200, 5200), 2600, 2, 0.045, v * rr(0.5, 1), 0.001, 0.25); s.bell(o, t, rr(1900, 2700), v * 0.3, 0.5); }, rise = (s: Sound, t: number, o: Out, f: number, d: number, v: number) => { s.tone(o, t, 'sawtooth', f, f * 4, d, v * 0.35, d * 0.8, 0.4); s.noise(o, t, 'bandpass', 300, 4200, 1.4, 0.12, v * 0.7, d, 0.4); };
/** Klang je Figur. Tiefer und länger, je mächtiger. */
const UNIT_SOUND: Record<FolkKind, Fx> = {
  coal: (s, t, _l, o) => { s.metal(o, t, 610, 0.07, 0.12, 0); s.noise(o, t + 0.22, 'highpass', 4200, 2600, 1, 0.12, 0.05); }, cannon: (s, t, l, o) => boom(s, t, o, 74 - l * 6, 0.34, 0.32), hammer: (s, t, l, o) => { s.metal(o, t, 330 - l * 30, 0.22, 0.6, 0.3); s.thud(o, t, 50, 0.5, 0.35); }, pipe: (s, t, _l, o) => { s.noise(o, t, 'lowpass', 900, 420, 1.4, 0.42, 0.26, 0.06); s.noise(o, t, 'bandpass', 2400, 1500, 2, 0.25, 0.05, 0.04); }, ember: (s, t, l, o) => { fire(s, t, l, o); s.bell(o, t, 660, 0.05, 0.5); }, kingF: (s, t, l, o) => { boom(s, t, o, 40, 0.75, 0.9); s.metal(o, t, 150, 0.2, 0.9, 0.5); fire(s, t + 0.05, l + 3, o); },
  gard: (s, t, _l, o) => { s.tone(o, t, 'sine', 260, 720, 0.06, 0.2, 0.002); s.noise(o, t + 0.26, 'lowpass', 900, 300, 1, 0.07, 0.14); }, star: (s, t, l, o) => { s.pluck(o, t, 196, 0.16, 0.12, 0); s.noise(o, t, 'bandpass', 5200, 2600, 3, 0.12, 0.07); s.bell(o, t + 0.1, 1568 + l * 130, 0.04, 0.35); }, root: (s, t, l, o) => { s.bow(o, t, 62, 0.18, 0.3, 420, 0.02); s.thud(o, t + 0.04, 46 - l * 3, 0.55, 0.4); s.noise(o, t + 0.05, 'bandpass', 700, 300, 3, 0.2, 0.16); }, pump: (s, t, _l, o) => { s.pluck(o, t, 110, 0.3, 0.18, 0); s.noise(o, t, 'bandpass', 500, 1600, 2, 0.2, 0.1, 0.06); s.thud(o, t + 0.66, 70, 0.45, 0.25); s.noise(o, t + 0.66, 'lowpass', 1500, 260, 2.2, 0.22, 0.3); }, stag: (s, t, _l, o) => [784, 988, 1175, 1568].forEach((f, i) => s.pluck(o, t + i * 0.045, f, 0.09, 0.4, 0.6)), kingD: (s, t, _l, o) => { s.horn(o, t, 98, 0.5, 0.24); boom(s, t, o, 44, 0.6, 0.7); s.noise(o, t, 'bandpass', 900, 240, 2.5, 0.5, 0.2); s.pluck(o, t + 0.05, 392, 0.12, 0.8, 0.7); },
  fish: (s, t, _l, o) => { s.noise(o, t + 0.24, 'lowpass', 2300, 500, 1.6, 0.06, 0.26); s.tone(o, t + 0.24, 'sine', 420, 170, 0.07, 0.18, 0.002); }, spear: (s, t, _l, o) => { s.noise(o, t, 'bandpass', 1300, 4600, 5, 0.13, 0.12); s.bell(o, t + 0.16, 2093, 0.06, 0.35); }, bear: (s, t, l, o) => { s.voice(o, t, 96 - l * 7, 66, 0.32, 0.65, 420, 980); s.noise(o, t + 0.05, 'highpass', 2600, 1200, 0.8, 0.12, 0.14); }, mammoth: (s, t, l, o) => { if (Math.random() < 0.4) s.voice(o, t, 250, 470, 0.42, 0.5, 780, 1500); s.thud(o, t + 0.04, 38, 0.85, 0.5); s.noise(o, t + 0.05, 'highpass', 3000, 1500, 0.7, 0.2, 0.06 + l * 0.01); }, aurora: (s, t, _l, o) => { for (const f of [587, 880, 1319]) s.tone(o, t, 'sine', f, f * 1.003, 0.7, 0.055, 0.09, 0.9); s.noise(o, t, 'highpass', 5200, 7600, 1, 0.4, 0.03, 0.1, 0.4); }, kingI: (s, t, _l, o) => { crack(s, t, o, 0.3); boom(s, t, o, 48, 0.55, 0.6); s.bell(o, t, 523, 0.16, 2.2, 0.9); },
  grave: (s, t, _l, o) => { s.noise(o, t, 'bandpass', 2600, 1300, 3, 0.13, 0.13, 0.03); rattle(s, t + 0.26, o, 2, 0.06); }, soul: (s, t, _l, o) => { s.noise(o, t, 'bandpass', 5200, 2200, 8, 0.26, 0.2, 0.01, 0.5); s.tone(o, t, 'sine', 1240, 980, 0.32, 0.05, 0.02, 0.8); }, bone: (s, t, _l, o) => { s.thud(o, t, 48, 0.6, 0.35); rattle(s, t + 0.03, o, 7, 0.1); }, crypt: (s, t, _l, o) => { s.voice(o, t, 130, 210, 0.45, 0.2, 900, 1700); rattle(s, t + 0.3, o, 6, 0.08); }, void: (s, t, _l, o) => { s.noise(o, t, 'bandpass', 260, 1900, 3, 0.05, 0.2, 0.16, 0.3); s.tone(o, t + 0.14, 'sawtooth', 210, 58, 0.24, 0.15, 0.004, 0.4); }, kingS: (s, t, _l, o) => { s.tone(o, t, 'sine', 120, 28, 1.1, 0.75, 0.01, 0.4); s.voice(o, t, 72, 50, 0.8, 0.45, 340, 760); s.noise(o, t, 'bandpass', 3600, 700, 6, 0.6, 0.12, 0.05, 0.7); },
  forge: (s, t, _l, o) => s.metal(o, t, 1180 + rr(-40, 40), 0.045, 0.35, 0.3), inn: (s, t, _l, o) => { s.bell(o, t, 1320, 0.03, 0.18, 0.1); s.tone(o, t + 0.05, 'triangle', 220, 190, 0.09, 0.03); }, lamp: (s, t, _l, o) => s.bell(o, t, 988, 0.03, 1.4, 0.9), altar: (s, t, _l, o) => s.voice(o, t, 78, 74, 1.1, 0.07, 300, 620),
};
const SOUNDS: Record<string, Fx> = {
  ...UNIT_SOUND,
  // Spezialattacken: aufladen, dann der Einschlag
  'ult-hammer': (s, t, l, o) => { rise(s, t, o, 70, 0.7, 0.4); for (let i = 0; i < 12; i++) { s.noise(o, t + 0.45 + i * 0.16, 'bandpass', 3000, 500, 2, 0.1, 0.12, 0.25); boom(s, t + 0.8 + i * 0.16, o, rr(38, 60), 0.4 + l * 0.05, 0.5); } },
  'ult-ember': (s, t, l, o) => { rise(s, t, o, 60, 0.5, 0.4); boom(s, t + 0.6, o, 34, 0.8, 1.2); for (let i = 0; i < 9; i++) { boom(s, t + 0.6 + i * 0.28, o, rr(44, 66), 0.35, 0.4); fire(s, t + 0.62 + i * 0.28, l, o); } },
  'ult-kingF': (s, t, _l, o) => { rise(s, t, o, 55, 0.7, 0.5); s.voice(o, t + 0.75, 95, 210, 0.5, 1.3, 520, 1250); s.voice(o, t + 1.2, 200, 60, 1.5, 1.4, 480, 1100); s.noise(o, t + 0.9, 'lowpass', 1600, 300, 0.8, 1.9, 0.6, 0.2, 0.5); boom(s, t + 0.8, o, 32, 0.9, 1.6); },
  'ult-root': (s, t, _l, o) => { rise(s, t, o, 50, 0.45, 0.35); for (let i = 0; i < 9; i++) { s.thud(o, t + 0.55 + i * 0.09, 52 + i * 3, 0.45, 0.3); s.noise(o, t + 0.55 + i * 0.09, 'bandpass', 800, 260, 3, 0.18, 0.28); } },
  'ult-stag': (s, t, _l, o) => { rise(s, t, o, 220, 0.5, 0.2); for (let i = 0; i < 26; i++) { s.pluck(o, t + 0.6 + i * 0.06, hz(74 + pick(PENTA) + (i % 3) * 5), 0.11, 0.5, 0.7); if (i % 3 === 0) s.noise(o, t + 0.55 + i * 0.06, 'bandpass', 5200, 1800, 3, 0.12, 0.12); } },
  'ult-kingD': (s, t, _l, o) => { s.horn(o, t, 73.4, 0.7, 0.5); s.horn(o, t + 0.45, 110, 1.6, 0.55); for (let i = 0; i < 26; i++) s.thud(o, t + 0.8 + i * 0.062, rr(46, 72), 0.4 * (1 - i / 40), 0.16); for (let i = 0; i < 6; i++) s.pluck(o, t + 0.85 + i * 0.2, hz(74 + PENTA[i]), 0.14, 1, 0.9); },
  'ult-bear': (s, t, _l, o) => { s.voice(o, t + 0.15, 88, 58, 0.8, 1.2, 420, 950); s.noise(o, t + 0.45, 'lowpass', 240, 1500, 0.7, 1.5, 0.7, 0.5, 0.5); boom(s, t + 0.6, o, 30, 0.7, 1.7); },
  'ult-aurora': (s, t, _l, o) => { rise(s, t, o, 330, 0.8, 0.25); s.noise(o, t + 0.65, 'bandpass', 6000, 900, 4, 0.05, 0.3, 0.22); boom(s, t + 0.9, o, 34, 1, 1.4); crack(s, t + 0.9, o, 0.6); crack(s, t + 1.0, o, 0.4); s.bell(o, t + 0.9, 392, 0.3, 3, 1); },
  'ult-kingI': (s, t, _l, o) => { for (const [f, d] of [[293.7, 0], [440, 0.12], [587.3, 0.24], [880, 0.36], [1318.5, 0.5]]) s.tone(o, t + d, 'sine', f, f * 1.004, 2.8, 0.13, 0.7, 1); s.noise(o, t + 0.3, 'bandpass', 700, 2600, 0.9, 1.9, 0.42, 0.8, 0.6); for (let i = 0; i < 5; i++) { crack(s, t + 0.8 + i * 0.4, o, 0.42); s.thud(o, t + 0.8 + i * 0.4, 44, 0.5, 0.4); } },
  'ult-bone': (s, t, _l, o) => { boom(s, t + 0.15, o, 42, 0.6, 0.8); rattle(s, t + 0.2, o, 14, 0.14); s.voice(o, t + 0.2, 60, 82, 0.7, 0.7, 330, 720); boom(s, t + 0.9, o, 30, 1.1, 1.3); rattle(s, t + 0.92, o, 16, 0.2); },
  'ult-void': (s, t, _l, o) => { rise(s, t, o, 90, 0.5, 0.3); for (let i = 0; i < 3; i++) { s.noise(o, t + 0.5 + i * 0.32, 'bandpass', 900, 5600, 7, 0.2, 0.5, 0.13, 0.7); s.metal(o, t + 0.62 + i * 0.32, 520, 0.14, 0.7, 0.7); s.voice(o, t + 0.6 + i * 0.32, 300, 190, 0.5, 0.25, 800, 1500); } },
  'ult-kingS': (s, t, _l, o) => { s.tone(o, t, 'sine', 30, 62, 0.5, 0.9, 2.4, 0.3); s.tone(o, t, 'sawtooth', 40, 180, 0.3, 0.2, 2.6, 0.6); s.noise(o, t + 0.4, 'bandpass', 180, 2400, 2, 0.2, 0.42, 2.5, 0.6); s.voice(o, t + 0.6, 66, 52, 2.2, 0.5, 300, 660); boom(s, t + 3.15, o, 26, 1.3, 1.8); },
  // Rund ums Spiel
  bau: (s, t, _l, o) => { s.thud(o, t, 105, 0.3, 0.12); s.pluck(o, t + 0.05, 330, 0.12, 0.2, 0.1); }, palisade: (s, t, _l, o) => { s.pluck(o, t, 150, 0.22, 0.09, 0); s.noise(o, t, 'bandpass', 900, 500, 2, 0.05, 0.16); }, ausbau: (s, t, l, o) => [0, 4, 7, 12].forEach((k, i) => s.pluck(o, t + i * 0.07, hz(62 + k + l * 2), 0.17, 0.5, 0.5)), weg: (s, t, _l, o) => [1568, 2093, 1760].forEach((f, i) => s.bell(o, t + i * 0.05, f, 0.06, 0.2, 0.1)),
  koenig: (s, t, _l, o) => { [50, 57, 62, 66].forEach((m, i) => s.horn(o, t + i * 0.16, hz(m), i === 3 ? 1.8 : 0.4, 0.34)); boom(s, t + 0.48, o, 36, 0.8, 1.2); s.bell(o, t + 0.48, 1174, 0.12, 2, 0.9); },
  klick: (s, t, _l, o) => s.pluck(o, t, 520, 0.09, 0.07, 0), nein: (s, t, _l, o) => { s.pluck(o, t, 175, 0.18, 0.1, 0); s.pluck(o, t + 0.09, 147, 0.18, 0.14, 0); }, tod: (s, t, _l, o) => { s.tone(o, t, 'square', rr(420, 620), 130, 0.09, 0.035, 0.002); s.noise(o, t, 'lowpass', 1300, 300, 1, 0.08, 0.09); }, bossTod: (s, t, _l, o) => { s.voice(o, t, 130, 40, 1.4, 1.2, 380, 900); boom(s, t + 0.5, o, 30, 1, 1.6); },
  knall: (s, t, _l, o) => boom(s, t, o, rr(62, 90), 0.26, 0.26), eis: (s, t, _l, o) => crack(s, t, o, 0.1), auf: (s, t, _l, o) => { rattle(s, t, o, 4, 0.05); s.tone(o, t, 'sine', 160, 320, 0.22, 0.05, 0.05, 0.6); }, leck: (s, t, _l, o) => { s.tone(o, t, 'sawtooth', 440, 220, 0.4, 0.22, 0.01, 0.3); s.tone(o, t + 0.18, 'sawtooth', 415, 196, 0.5, 0.22, 0.01, 0.3); s.noise(o, t, 'lowpass', 2600, 300, 1, 0.5, 0.26); }, zeigen: (s, t, _l, o) => { s.bell(o, t, 1046, 0.14, 0.7, 0.6); s.bell(o, t + 0.14, 1397, 0.12, 0.9, 0.6); },
};
export const SOUND_NAMES = Object.keys(SOUNDS);

/** Gesprochene Sprüche, eine Datei je Volk. Sie laden erst, wenn jemand dieses Volk spielt. */
const VOICE_FILES = [() => import('./stimmen/0.ts'), () => import('./stimmen/1.ts'), () => import('./stimmen/2.ts'), () => import('./stimmen/3.ts')];
type Tape = { plan: Record<string, [start: number, dauer: number]>; sound: AudioBuffer };

/** Der Klang im laufenden Spiel: startet erst nach dem ersten Klick, schweigt im Hintergrund. */
export class Speaker {
  s: Sound | null = null; vol = { music: 0.7, sfx: 0.8, voice: 0.9, mute: false }; private ctx: AudioContext | null = null; private tapes: (Tape | Promise<void> | null)[] = [null, null, null, null]; private want = new Set<number>(); private talk: { end: number; g: GainNode; loud: boolean } | null = null; private lastLine = new Map<string, number>();
  start() { if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; } try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } this.s = new Sound(this.ctx); this.apply(); for (const v of this.want) this.voices(v); setInterval(() => { if (this.ctx!.state !== 'running') return; this.s!.catchUp(this.ctx!.currentTime); this.s!.pump(this.ctx!.currentTime + 0.28); }, 60); document.addEventListener('visibilitychange', () => void (document.hidden ? this.ctx!.suspend() : this.ctx!.resume())); }
  /** Holt die Stimmen eines Volkes. Vor dem ersten Klick merkt es sich nur, was gebraucht wird. */
  voices(race: number) {
    this.want.add(race); if (!this.ctx || this.tapes[race]) return; const ctx = this.ctx;
    this.tapes[race] = VOICE_FILES[race]().then(async m => { const raw = Uint8Array.from(atob(m.ton), c => c.charCodeAt(0)); this.tapes[race] = { plan: m.plan, sound: await ctx.decodeAudioData(raw.buffer) }; }).catch(e => { console.warn('Stimmen fehlen', e); });
  }
  /** Lässt eine Figur sprechen, mit `ult` ruft sie ihre Spezialattacke. Sagt false, wenn nichts zu hören ist, dann hilft die Sprechblase. */
  say(kind: FolkKind, x = 0, ult = false): boolean {
    const ctx = this.ctx, tape = this.tapes[UNITS[kind].race]; if (!ctx || !this.s || ctx.state !== 'running' || this.vol.mute || !this.vol.voice || !tape || !('sound' in tape)) return false;
    const t = ctx.currentTime, now = this.talk; if (now && t < now.end) { if (!ult || now.loud) return true; now.g.gain.setTargetAtTime(0, t, 0.04); }                 // eine Stimme aufs Mal, nur ein Ruf fällt anderen ins Wort
    const n = Object.keys(tape.plan).filter(k => new RegExp(`^${kind}\\d$`).test(k)), old = this.lastLine.get(kind) ?? -1; let i = (Math.random() * n.length) | 0; if (i === old) i = (i + 1) % n.length; const cut = tape.plan[ult ? 'ult-' + kind : n[i]]; if (!cut) return false; if (!ult) this.lastLine.set(kind, i);
    const src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); src.buffer = tape.sound; g.gain.value = this.vol.voice * (ult ? 2.1 : 1.8); p.pan.value = Math.max(-0.6, Math.min(0.6, x * 0.6)); src.connect(g).connect(p).connect(this.s.speech); src.start(t + 0.01, cut[0], cut[1] + 0.07); this.talk = { end: t + cut[1], g, loud: ult };
    const m = this.s.music.gain, full = this.vol.music * 1.9; m.setTargetAtTime(full * 0.6, t, 0.06); m.setTargetAtTime(full, t + cut[1], 0.25); return true;                       // die Musik macht kurz Platz
  }
  apply() { if (!this.s || !this.ctx) return; const t = this.ctx.currentTime, k = this.vol.mute ? 0 : 1; this.s.music.gain.setTargetAtTime(this.vol.music * 1.9 * k, t, 0.05); this.s.sfx.gain.setTargetAtTime(this.vol.sfx * 0.8 * k, t, 0.05); }
  play(name: string, lv = 1, x = 0, vol = 1) { if (this.s && !this.vol.mute && this.ctx!.state === 'running') this.s.play(name, lv, x, this.ctx!.currentTime, vol); }
}
