// Wünsche und Reklamationen aus dem Spiel. Auf Cloudflare gehen sie an /api/feedback,
// im geteilten Artefakt in dessen Datenbank. Text von anderen wird nur als Text angezeigt.
export type Kind = 'wunsch' | 'reklamation';
export type Status = 'neu' | 'in arbeit' | 'eingebaut' | 'abgelehnt';
export interface Entry { typ: Kind; text: string; name: string; status: Status; at: number; antwort?: string }
export interface Box { send(typ: Kind, text: string, name: string, info: Record<string, unknown>): Promise<void>; list(): Promise<Entry[]>; note?(info: Record<string, unknown>): Promise<void> }
export const MAX_TEXT = 800;

interface Doc { data(): Record<string, unknown> | undefined }
interface Db { collection(p: string): { add(d: Record<string, unknown>): Promise<unknown>; orderBy(f: string, d: 'desc'): { limit(n: number): { get(): Promise<{ docs: Doc[] }> } } } }
const clean = (d: Record<string, unknown> | undefined): Entry => ({ typ: d?.typ === 'reklamation' ? 'reklamation' : 'wunsch', text: String(d?.text ?? '').slice(0, MAX_TEXT), name: String(d?.name ?? '').slice(0, 20), at: Number(d?.at) || 0, status: (['in arbeit', 'eingebaut', 'abgelehnt'] as Status[]).find(s => s === d?.status) ?? 'neu', antwort: d?.antwort ? String(d.antwort).slice(0, 300) : undefined });

const viaServer: Box = {
  async send(typ, text, name, info) { const r = await fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ typ, text, name, info }) }); if (!r.ok) throw new Error(r.status === 429 ? 'Das waren viele auf einmal. Versuche es in einer Stunde nochmals.' : 'Das Feedback kam nicht an. Versuche es nochmals.'); },
  async note(info) { const r = await fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ typ: 'messung', info }) }); if (!r.ok) throw new Error('Nicht angekommen'); },
  async list() { const r = await fetch('/api/feedback'); return r.ok ? ((await r.json()) as Record<string, unknown>[]).map(clean) : []; },
};
const viaDb = (db: Db): Box => ({
  async send(typ, text, name, info) { try { await db.collection('feedback').add({ typ, text, name, info, status: 'neu', at: Date.now() }); } catch (e) { throw new Error((e as { code?: string }).code === 'invalid_argument' ? 'Du darfst hier nur zuschauen. Bitte um das Recht, mitzuarbeiten.' : 'Das Feedback kam nicht an. Versuche es nochmals.'); } },
  /** Messung des Leistungstests, landet getrennt vom Feedback. */
  async note(info) { await db.collection('messung').add({ ...info, at: Date.now() }); },
  async list() { return (await db.collection('feedback').orderBy('at', 'desc').limit(12).get()).docs.map(d => clean(d.data())); },
});
let box: Promise<Box | null> | null = null;
/** Der Briefkasten dieser Fassung, oder null, wenn es keinen gibt. */
export function mailbox(server: boolean): Promise<Box | null> {
  return (box ??= server ? Promise.resolve(viaServer) : (async () => { const c = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude, db = (await c?.use('db').catch(() => null)) as Db | null | undefined; return db ? viaDb(db) : null; })());
}
