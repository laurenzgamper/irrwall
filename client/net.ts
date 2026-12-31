// Drei Arten zu spielen, eine Schnittstelle: allein im Browser, im Raum eines Artefakts
// (ein Spieler rechnet) oder auf Cloudflare (der Server rechnet).
import { Sim, encode, parcels, HOST_ONLY } from '../shared/sim.ts';
import type { Command, Snapshot } from '../shared/sim.ts';
import { MAX_PLAYERS } from '../shared/config.ts';

export interface Session {
  kind: 'solo' | 'room' | 'server'; code: string; slot: number; host: boolean; interval: number; /** 0 heisst angehalten, das geht nur allein. Das Tempo steht im Spielstand. */ speed: 0 | 1;
  onSnap: (s: Snapshot) => void; onStatus: (text: string, fatal?: boolean) => void;
  send(c: Command): void; leave(): void;
}
const noop = () => {};
/** Kennung dieses Tabs. Sie überlebt das Neuladen, damit man seinen Platz behält. */
const tabId = () => { try { const k = 'irrwall-pid'; let v = sessionStorage.getItem(k); if (!v) sessionStorage.setItem(k, (v = crypto.randomUUID())); return v; } catch { return crypto.randomUUID(); } };
/** Meldet, wie viele Sekunden vergangen sind, auch wenn der Browser den Timer verzögert. */
class Loop {
  last = performance.now(); id: ReturnType<typeof setInterval>;
  constructor(every: number, run: (secs: number) => void, after: () => void, speed: () => number) {
    this.id = setInterval(() => {
      const now = performance.now(), secs = Math.min(1, (now - this.last) / 1000) * speed(); this.last = now;
      run(secs); after();
    }, every);
  }
  stop() { clearInterval(this.id); }
}

export function solo(name: string): Session {
  const sim = new Sim(); sim.join(name);
  const s: Session = { kind: 'solo', code: '', slot: 0, host: true, interval: 50, speed: 1, onSnap: noop, onStatus: noop, send: c => { sim.command(0, c); }, leave: () => loop.stop() };
  const loop = new Loop(50, t => sim.advance(t), () => { if (!document.hidden) s.onSnap(encode(sim)); }, () => (document.hidden ? 0 : s.speed));
  (s as { sim?: Sim }).sim = sim;
  return s;
}

/** Cloudflare: ein Durable Object pro Code. */
export function server(name: string, code: string): Session {
  let ws: WebSocket | null = null, gone = false, tries = 0;
  const pid = tabId();
  const s: Session = { kind: 'server', code, slot: -1, host: false, interval: 100, speed: 1, onSnap: noop, onStatus: noop, send: c => { if (ws?.readyState === 1) ws.send(JSON.stringify({ a: 'cmd', c })); }, leave: () => { gone = true; ws?.close(); } };
  const open = () => {
    if (gone) return;                                               // während der Wartezeit verlassen
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${code}`);
    ws.onopen = () => { tries = 0; ws!.send(JSON.stringify({ a: 'join', name, pid })); s.onStatus(''); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.a === 'you') { s.slot = m.slot; s.host = m.host; }
      if (m.a === 'snap') { s.interval = m.s.ph === 'wave' && m.s.sp > 2 ? 50 : 100; s.onSnap(m.s); }
      if (m.a === 'no') { gone = true; s.onStatus(m.why, true); }
    };
    ws.onclose = () => { if (gone) return; if (++tries > 6) return s.onStatus('Die Verbindung zum Raum ist weg.', true); s.onStatus('Verbindung unterbrochen, ich versuche es wieder …'); setTimeout(open, 500 * tries); };
  };
  open();
  return s;
}

// ---------- Raum im Artefakt ----------
// Alles läuft über «presence»: das darf jeder senden, der die Seite offen hat, und der
// neueste Stand gewinnt. Befehle bleiben stehen, bis der Gastgeber sie quittiert.
interface Peer { peer: string; sameTab: boolean; presence: Record<string, unknown> }
interface NamedRoom { presence(p: Record<string, unknown>): Promise<void>; peers(): readonly Peer[]; onPeers(f: (c: { peers: readonly Peer[] }) => void, e?: (e: { code: string }) => void): () => void; leave(): Promise<void> }
export interface RoomApi { join(name: string): Promise<NamedRoom> }
type Sent = [seq: number, c: Command];

export async function room(api: RoomApi, name: string, code: string, create: boolean): Promise<Session> {
  const r = await api.join('irrwall-' + code.toLowerCase());
  const s: Session = { kind: 'room', code, slot: create ? 0 : -1, host: create, interval: create ? 50 : 160, speed: 1, onSnap: noop, onStatus: noop, send: noop, leave: noop };
  const str = (v: unknown) => (typeof v === 'string' ? v.slice(0, 16) : '');
  if (create) {
    const sim = new Sim(); sim.join(name);
    const seats = new Map<string, { slot: number; seq: number; id: string }>();
    // Nach «Nochmals spielen» rücken die Plätze zusammen, genau wie auf dem Server.
    s.send = c => { const before = sim.phase; sim.command(0, c); if (before !== 'lobby' && sim.phase === 'lobby') [...seats.values()].sort((a, b) => a.slot - b.slot).forEach((q, i) => (q.slot = i + 1)); };
    const off = r.onPeers(({ peers }) => {
      const here = new Set(peers.map(p => p.peer));
      for (const p of peers) {
        if (p.sameTab || !str(p.presence.n)) continue;
        if (!seats.has(p.peer)) {
          // Wer die Seite neu lädt, bringt seine Kennung mit und bekommt seinen Platz zurück.
          const id = typeof p.presence.i === 'string' ? p.presence.i.slice(0, 40) : '', old = id && [...seats].find(([, q]) => q.id === id);
          if (old) { seats.delete(old[0]); seats.set(p.peer, { ...old[1], seq: 0 }); }
          else { const pl = sim.join(str(p.presence.n)); if (!pl) continue; seats.set(p.peer, { slot: pl.slot, seq: 0, id }); }
        }
        const seat = seats.get(p.peer)!, list = Array.isArray(p.presence.c) ? (p.presence.c as Sent[]) : [];
        for (const it of list) { if (!Array.isArray(it) || typeof it[0] !== 'number' || it[0] <= seat.seq || !it[1]) continue; seat.seq = it[0]; if (!HOST_ONLY.has(it[1].k)) sim.command(seat.slot, it[1]); }
      }
      for (const [peer, seat] of seats) if (!here.has(peer)) { sim.leave(seat.slot); seats.delete(peer); if (sim.phase === 'lobby') for (const q of seats.values()) if (q.slot > seat.slot) q.slot--; }
    }, () => s.onStatus('Der Raum ist nicht mehr erreichbar.', true));
    let n = 0;
    const loop = new Loop(50, t => sim.advance(t), () => {
      const snap = encode(sim); s.onSnap(snap);
      if (++n % 3) return; const k = Object.fromEntries([...seats].map(([p, q]) => [p, [q.slot, q.seq]]));
      // Der Raum trägt 4 KB. Wird es enger, gehen die Teile des Spielstands reihum hinaus.
      const list = parcels(snap, 3900 - JSON.stringify({ h: 1, k }).length), out = list[(n / 3) % list.length];
      r.presence({ h: 1, s: out, k }).catch(noop);
    }, () => 1);
    s.leave = () => { off(); loop.stop(); r.leave().catch(noop); }; (s as { sim?: Sim }).sim = sim;
    return s;
  }
  let seq = 0, open: Sent[] = [], seen = false, lost: ReturnType<typeof setTimeout> | undefined;
  const id = tabId(); let full = 0, last: Snapshot | null = null;
  const push = () => r.presence({ n: name, i: id, c: open }).catch(noop);
  s.send = c => { open.push([++seq, c]); if (open.length > 24) open.shift(); push(); };
  const off = r.onPeers(({ peers }) => {
    const h = peers.find(p => p.presence.h), me = peers.find(p => p.sameTab);
    if (!h) { if (seen && !lost) lost = setTimeout(() => s.onStatus('Der Gastgeber hat das Spiel verlassen.', true), 4000); return; }
    seen = true; clearTimeout(lost); lost = undefined;
    const ack = me && (h.presence.k as Record<string, [number, number]> | undefined)?.[me.peer];
    if (ack) { s.slot = ack[0]; const left = open.filter(o => o[0] > ack[1]); if (left.length !== open.length) { open = left; push(); } }
    const part = h.presence.s as Partial<Snapshot> | undefined; if (!part) return; const snap = (last = { ...last, ...part, cf: part.cr === undefined ? last?.cf : part.cf, ct: part.cr === undefined ? last?.ct ?? last?.t : part.t } as Snapshot); if (snap.ph !== 'won' && snap.ph !== 'lost') delete snap.st;
    if (s.slot < 0 && snap.p.length >= MAX_PLAYERS && ++full > 25) return s.onStatus('Dieser Raum ist voll.', true);
    if (s.slot >= 0) s.onSnap(snap);
  }, () => s.onStatus('Der Raum ist nicht mehr erreichbar.', true));
  push();
  setTimeout(() => { if (!seen) s.onStatus('In diesem Raum ist niemand. Stimmt der Code?', true); }, 8000);
  s.leave = () => { off(); r.leave().catch(noop); };
  return s;
}
export const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[(Math.random() * 23) | 0]).join('');
