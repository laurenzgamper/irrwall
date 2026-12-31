// Der Raum im Artefakt, ohne Browser: ein Gastgeber rechnet, Gäste schicken Befehle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { room } from '../client/net.ts';
import type { RoomApi, Session } from '../client/net.ts';
import type { Snapshot } from '../shared/sim.ts';

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
/** Ein Raum im Arbeitsspeicher. Jeder Beitritt ist ein eigener Tab mit eigener Kennung. */
function hall() {
  const tabs = new Map<string, { presence: Record<string, unknown>; f: ((c: { peers: never[] }) => void)[] }>(); let n = 0;
  const fire = () => { for (const [me, t] of tabs) for (const f of t.f) f({ peers: [...tabs].map(([peer, q]) => ({ peer, sameTab: peer === me, presence: q.presence })) as never[] }); };
  const api: RoomApi = { async join() { const me = 'p' + ++n; tabs.set(me, { presence: {}, f: [] }); return { async presence(p) { const t = tabs.get(me); if (!t) return; assert.ok(JSON.stringify(p).length < 4096); t.presence = structuredClone(p); fire(); }, peers: () => [], onPeers(f) { tabs.get(me)!.f.push(f as never); return () => {}; }, async leave() { tabs.delete(me); fire(); } }; } };
  return api;
}
const watch = (s: Session) => { const o: { s: Snapshot | null; t: string } = { s: null, t: '' }; s.onSnap = q => (o.s = q); s.onStatus = q => (o.t = q); return o; };
/** Jeder Tab hat seine eigene Kennung in sessionStorage. */
const asTab = (id: string) => { (globalThis as { sessionStorage?: unknown }).sessionStorage = { getItem: () => id, setItem: () => {} }; };

test('Raum: Plätze stimmen nach Weggehen, Neuladen und «Nochmals spielen»', async () => {
  const api = hall(); const A = await room(api, 'Mara', 'ABCD', true), a = watch(A);
  asTab('b'); const B = await room(api, 'Jonas', 'ABCD', false); watch(B); await wait(250);
  asTab('c'); let C = await room(api, 'Lea', 'ABCD', false), c = watch(C); await wait(400);
  assert.equal(B.slot, 1); assert.equal(C.slot, 2); assert.ok(c.s);
  A.send({ k: 'start', diff: 1 }); await wait(250); assert.equal(c.s!.ph, 'build');
  // Lea lädt neu, bevor der alte Tab als weg gilt: gleicher Platz, kein vierter Spieler
  C = await room(api, 'Lea', 'ABCD', false); c = watch(C); await wait(500); assert.equal(C.slot, 2); assert.equal(a.s!.p.length, 3);
  B.leave(); await wait(250); assert.equal(a.s!.p[1][3], 0);
  (A as unknown as { sim: { phase: string } }).sim.phase = 'lost'; A.send({ k: 'again' }); await wait(500);
  assert.equal(a.s!.p.length, 2); assert.equal(C.slot, 1, 'Lea rückt nach'); C.send({ k: 'race', r: 3 }); await wait(400); assert.equal(a.s!.p[1][6], 3, 'Befehle treffen den richtigen Platz');
  A.leave(); C.leave();
});
test('Raum: der neunte Gast erfährt, dass kein Platz frei ist', async () => {
  const api = hall(), A = await room(api, 'A', 'ABCD', true); watch(A); const all = [A]; for (const n of ['B', 'C', 'D', 'F', 'G', 'H', 'I']) { asTab(n); const s = await room(api, n, 'ABCD', false); watch(s); all.push(s); await wait(60); }
  asTab('E'); const E = await room(api, 'E', 'ABCD', false), e = watch(E); all.push(E); for (let i = 0; i < 80 && !e.t; i++) await wait(100); assert.match(e.t, /voll/); all.forEach(s => s.leave());
});

test('Raum: Nur wer eröffnet hat, stellt das Tempo um, und alle sehen es', async () => {
  const api = hall(), A = await room(api, 'A', 'ABCD', true), a = watch(A); asTab('B'); const B = await room(api, 'B', 'ABCD', false), b = watch(B); await wait(250);
  A.send({ k: 'start', diff: 1 }); await wait(200); B.send({ k: 'speed', n: 4 }); await wait(400); assert.equal(a.s!.sp, 1); A.send({ k: 'speed', n: 2 }); await wait(400); assert.equal(b.s!.sp, 2); A.leave(); B.leave();
});
