// Leistungstest: zeigt immer mehr und immer feinere Figuren, bis die Bildrate nachgibt.
// Daraus folgt, wie fein die Figuren im Spiel auf diesem Computer sein dürfen.
export interface Stage { count: number; fine: number }
export interface Reading { count: number; fine: number; tris: number; fps: number; low: number; gpu: number | null }
export interface Verdict { finest: number; gain: number; most: number; fps: number; readings: Reading[]; end: 'eingebrochen' | 'alles geschafft' }
export const FINE_NAMES = ['grob', 'fein', 'sehr fein', 'extrem fein'];
/** Reihenfolge der Belastung. Zuerst steigt die Feinheit, danach die Zahl der Figuren. */
export const STAGES: Stage[] = [{ count: 0, fine: 0 }, { count: 60, fine: 0 }, { count: 60, fine: 1 }, { count: 60, fine: 2 }, { count: 60, fine: 3 }, { count: 120, fine: 3 }, { count: 240, fine: 3 }, { count: 480, fine: 3 }];
/** Bildrate, die ein Test halten muss: 55, auf langsameren Bildschirmen neun Zehntel ihrer Bildrate. */
export const goal = (base: number) => Math.min(55, base * 0.9);
/**
 * Macht aus den Messungen eine Einstellung. Ein voller Vierer-Endkampf braucht mit feinen Figuren rund 5 Millionen
 * Dreiecke je Bild. Effekte, Schatten und Leuchten brauchen auch Zeit, darum zählt nur, was mit viel Reserve läuft.
 */
export function judge(r: Reading[]): Verdict {
  const base = r[0]?.fps ?? 60, need = goal(base), ok = r.filter(x => x.fps >= need), best = ok.reduce<Reading | null>((a, x) => (!a || x.tris > a.tris ? x : a), null), M = (best?.tris ?? 0) / 1e6, lost = r.some(x => x.fps < need);
  const [finest, gain] = M >= 60 ? [3, 3] : M >= 30 ? [3, 2] : M >= 16 ? [3, 1] : M >= 9 ? [2, 1] : M >= 4 ? [1, 1] : [0, 1];
  return { finest, gain, most: best?.tris ?? 0, fps: Math.round(best?.fps ?? base), readings: r, end: lost ? 'eingebrochen' : 'alles geschafft' };
}

interface Rig { stage(s: Stage): Promise<void>; frame(): void; tris(): number; gl: WebGL2RenderingContext }
/** Misst, wie lange die Grafikkarte je Bild rechnet. Nicht jeder Browser verrät es. */
class Gpu {
  private gl: WebGL2RenderingContext; private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private open: WebGLQuery[] = []; ms: number[] = [];
  constructor(gl: WebGL2RenderingContext) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.ext; }
  wrap(f: () => void) {
    const { gl, ext } = this; if (!ext) return f(); const q = gl.createQuery(); if (!q) return f(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); try { f(); } finally { gl.endQuery(ext.TIME_ELAPSED_EXT); } this.open.push(q);
    while (this.open.length && gl.getQueryParameter(this.open[0], gl.QUERY_RESULT_AVAILABLE)) { const o = this.open.shift()!; if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.ms.push(gl.getQueryParameter(o, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(o); }
  }
  take() { const l = this.ms.sort((a, b) => a - b); this.ms = []; return l.length ? l[l.length >> 1] : null; }
}
const next = () => new Promise<number>(r => requestAnimationFrame(r));
/** Läuft alle Belastungen durch. `tell` meldet den Fortschritt, `stopped` bricht ab. */
export async function bench(rig: Rig, tell: (i: number, s: Stage, r: Reading[]) => void, stopped: () => boolean, secs = 1.7): Promise<Verdict | null> {
  const gpu = new Gpu(rig.gl), out: Reading[] = [];
  for (let i = 0; i < STAGES.length; i++) {
    const s = STAGES[i]; tell(i, s, out); await next(); await rig.stage(s); let before = await next(), time = 0; const warm = before + 700, list: number[] = [];
    // Erst einschwingen lassen, dann messen. Wartet mindestens acht Bilder ab, auch wenn sie sehr langsam kommen.
    while (before < warm) { if (stopped()) return null; gpu.wrap(() => rig.frame()); before = await next(); } gpu.take();
    while (time < secs * 1000 || list.length < 8) { if (stopped()) return null; gpu.wrap(() => rig.frame()); const t = await next(), d = t - before; before = t; if (document.hidden || d > 2500) return null; list.push(d); time += d; }
    const sort = [...list].sort((a, b) => a - b), g = gpu.take(); out.push({ ...s, tris: rig.tris(), fps: Math.round(((list.length * 1000) / time) * 10) / 10, low: Math.round(1000 / sort[Math.floor(sort.length * 0.95)]), gpu: g === null ? null : Math.round(g * 10) / 10 });
    if (i && out[i].fps < goal(out[0].fps) * 0.6) break;                                                          // weiter zu steigern bringt nichts mehr
  }
  tell(STAGES.length, STAGES[STAGES.length - 1], out); return judge(out);
}
/** Name der Grafikkarte, falls der Browser ihn verrät. */
export function card(gl: WebGL2RenderingContext) { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 120); }
