// Die Werkstatt: nimmt Aufträge für Modelle an und lässt sie im Hintergrund bauen. Ein Volk braucht über eine Sekunde Rechenzeit,
// im Bild wäre das ein langes Stocken. Kann der Browser keinen Hintergrund starten, entstehen die Modelle einzeln in Pausen.
import { Fine } from './models.ts';
import type { Shape } from './models.ts';
import { folk, folkKnown, learnFolk, minionKnown, learnMinion } from './folk.ts';
import { creep, creepKnown, learnCreep } from './gegner.ts';
import { unpack } from './pack.ts';
import type { FolkKind, CreepKind } from '../../shared/config.ts';

/** Ein Modell in einer Feinheit. Stufe 0 heisst: ein Gegner, dann ist `owner` seine Fassung. «bones» ist das Skelett, das gibt es nur in einer Feinheit. */
export interface Piece { kind: FolkKind | CreepKind | 'bones'; level: number; owner: number; q: number }
interface Job extends Piece { key: string; /** Wann es eilig wurde, 0 heisst auf Vorrat. */ rush: number; done: Promise<void>; tell: () => void }
interface Smith { w: Worker; job: Job | null }

export const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 30));
const jobs = new Map<string, Job>(); let queue: Job[] = [], calls = 0, smiths: Smith[] | null = null, pausing = false;
const fineOf = (p: Piece) => (p.level ? folk(p.kind as FolkKind, p.level, p.owner) : creep(p.kind as CreepKind, p.owner)).root.userData.fine as Fine;
const known = (p: Piece) => (p.kind === 'bones' ? minionKnown() : p.level ? folkKnown(p.kind as FolkKind, p.level, p.owner) : creepKnown(p.kind as CreepKind, p.owner)) && (!p.q || !!fineOf(p).get(p.q));

function hire() {
  smiths = []; const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 2));
  try { for (let i = 0; i < n; i++) { const s: Smith = { w: new Worker(new URL('./smith.ts', import.meta.url), { type: 'module' }), job: null }; s.w.onmessage = e => { const j = s.job!; s.job = null; keep(j, e.data); work(); }; s.w.onerror = e => { e.preventDefault(); quit(); }; smiths.push(s); } } catch { quit(); }
}
/** Ohne Hintergrund geht es hier weiter, auch mit dem, was gerade in Arbeit war. */
function quit() { for (const s of smiths ?? []) { s.w.terminate(); if (s.job) queue.unshift(s.job); } smiths = []; work(); }
function keep(j: Job, data: unknown) {
  if (j.kind === 'bones') learnMinion(unpack(data) as Parameters<typeof learnMinion>[0]); else if (j.q) fineOf(j).set(j.q, unpack(data) as Shape); else if (j.level) learnFolk(j.kind as FolkKind, j.level, j.owner, unpack(data) as Parameters<typeof learnFolk>[3]); else learnCreep(j.kind as CreepKind, j.owner, unpack(data) as Parameters<typeof learnCreep>[2]); end(j);
}
function end(j: Job) { jobs.delete(j.key); j.tell(); }
/** Das zuletzt Verlangte zuerst: Wer schnell durch die Völker klickt, wartet nicht auf die übersprungenen. */
function next() { let best = 0; queue.forEach((j, i) => { if (j.rush > queue[best].rush) best = i; }); return queue.splice(best, 1)[0] as Job | undefined; }
function work() {
  if (!smiths) hire();
  if (smiths!.length) { for (const s of smiths!) if (!s.job) { let j = next(); while (j && known(j)) { end(j); j = next(); } if (!j) return; s.job = j; s.w.postMessage({ kind: j.kind, level: j.level, owner: j.owner, q: j.q } satisfies Piece); } return; }
  if (pausing || !queue.length) return; pausing = true; const pause = queue.some(j => j.rush) ? (f: () => void) => setTimeout(f, 16) : idle; pause(() => { pausing = false; const j = next(); if (j) { if (j.kind === 'bones') learnMinion(); else fineOf(j).make(j.q); end(j); } work(); });
}
/** Bestellt ein Modell. `soon` drängt sich vor alles, was nur auf Vorrat entsteht. Danach liefern `folk`, `creep` und `Fine.get` es sofort. */
export async function order(p: Piece, soon = false): Promise<void> {
  if (p.q && !known({ ...p, q: 0 })) await order({ ...p, q: 0 }, soon); if (known(p)) return;
  const key = [p.kind, p.level, p.owner, p.q].join(); let j = jobs.get(key); if (j) { if (soon) j.rush = ++calls; return j.done; }
  let tell = () => {}; const done = new Promise<void>(r => { tell = r; }); j = { ...p, key, rush: soon ? ++calls : 0, done, tell }; jobs.set(key, j); queue.push(j); work(); return done;
}
Fine.order = (id, q) => order({ ...id, q });
