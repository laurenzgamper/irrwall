// Ein Durable Object pro Raumcode. Es rechnet die Partie und schickt zehnmal pro
// Sekunde den Spielstand. Der Browser darf nur Befehle schicken.
import { DurableObject } from 'cloudflare:workers';
import { Sim, encode } from '../shared/sim.ts';
import type { Command } from '../shared/sim.ts';
import { TICK, MAX_PLAYERS } from '../shared/config.ts';

interface Env {
  ROOMS: DurableObjectNamespace<GameRoom>; ASSETS: Fetcher; DB: D1Database;
}
interface Conn { ws: WebSocket; pid: string; slot: number; budget: number }

const IDLE_LOBBY = 5 * 60_000;   // Wartet niemand mehr aktiv, schliesst der Raum und kostet nichts.
const IDLE_END = 3 * 60_000;
const EMPTY = 60_000;            // So lange wartet eine angehaltene Partie auf ihre Spieler.
const KNOCK = 10_000;            // Wer verbunden ist und nicht beitritt, fliegt raus. Offene Leitungen halten den Raum wach.

export class GameRoom extends DurableObject<Env> {
  sim = new Sim();
  conns: Conn[] = [];
  seats = new Map<string, number>();       // Browser-Kennung → Platz, fürs Wiederkommen
  timer: ReturnType<typeof setInterval> | null = null;
  last = 0; acc = 0; frame = 0; idleSince = 0; emptySince = 0;

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket erwartet', { status: 426 });
    const pair = new WebSocketPair(), ws = pair[1];
    ws.accept();
    const c: Conn = { ws, pid: '', slot: -1, budget: 40 };
    ws.addEventListener('message', e => this.hear(c, e.data));
    const bye = () => this.drop(c);
    ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    this.idleSince = Date.now(); setTimeout(() => { if (c.slot < 0) ws.close(1000); }, KNOCK);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  private hear(c: Conn, raw: unknown) {
    if (typeof raw !== 'string' || raw.length > 400 || c.budget <= 0) return;
    c.budget--;
    let m: { a?: string; name?: unknown; pid?: unknown; c?: Command };
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.a === 'join' && c.slot < 0) return this.seat(c, String(m.name ?? '').trim().slice(0, 12) || 'Gast', String(m.pid ?? '').slice(0, 40));
    if (m.a !== 'cmd' || c.slot < 0 || !m.c || typeof m.c !== 'object') return;
    this.idleSince = Date.now();
    if ((m.c.k === 'start' || m.c.k === 'again' || m.c.k === 'map') && c.slot !== this.hostSlot()) return;
    const before = this.sim.phase;
    try { this.sim.command(c.slot, m.c); } catch (e) { console.error('Befehl abgelehnt', e); return; }
    if (before !== this.sim.phase && this.sim.phase === 'lobby') this.reseat();
    this.push();
  }
  private hostSlot() { return Math.min(...this.conns.filter(c => c.slot >= 0).map(c => c.slot)); }

  private seat(c: Conn, name: string, pid: string) {
    const known = pid ? this.seats.get(pid) : undefined, p = known !== undefined ? this.sim.players[known] : undefined;
    if (p) {
      // Dieselbe Kennung kommt wieder: Die alte Leitung ist tot oder gehört einem verdoppelten Tab. Der Platz wandert mit.
      const old = this.conns.find(o => o.slot === known); if (old) { this.conns = this.conns.filter(o => o !== old); this.say(old, { a: 'no', why: 'Das Spiel läuft jetzt in einem anderen Tab.' }); try { old.ws.close(1000); } catch { /* war schon zu */ } }
      p.online = true; c.slot = known!;
    }
    else {
      const taken = new Set(this.sim.players.map(q => q.name)); let n = name, i = 2;
      while (taken.has(n)) n = `${name} ${i++}`;
      const joined = this.sim.players.length < MAX_PLAYERS ? this.sim.join(n) : null;
      if (!joined) { c.ws.send(JSON.stringify({ a: 'no', why: 'Dieser Raum ist voll.' })); c.ws.close(1000); return; }
      c.slot = joined.slot;
    }
    c.pid = pid; this.seats.set(pid, c.slot); this.conns.push(c);
    this.you(); this.push(); this.run();
  }
  private drop(c: Conn) {
    if (!this.conns.includes(c)) return;
    this.conns = this.conns.filter(o => o !== c);
    const lobby = this.sim.phase === 'lobby';
    this.sim.leave(c.slot);
    if (lobby) { this.seats.delete(c.pid); for (const o of this.conns) if (o.slot > c.slot) { o.slot--; this.seats.set(o.pid, o.slot); } }
    if (!this.conns.length) this.emptySince = Date.now(); else { this.you(); this.push(); }
  }
  /** Nach «Nochmals spielen» rücken die Plätze zusammen. */
  private reseat() { this.seats.clear(); this.conns.sort((a, b) => a.slot - b.slot).forEach((c, i) => { c.slot = i; this.seats.set(c.pid, i); }); this.you(); }
  private you() { const h = this.hostSlot(); for (const c of this.conns) this.say(c, { a: 'you', slot: c.slot, host: c.slot === h }); }
  private say(c: Conn, m: unknown) { try { c.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch { /* schliesst gleich */ } }
  private push() { const m = JSON.stringify({ a: 'snap', s: encode(this.sim) }); for (const c of this.conns) this.say(c, m); }

  private run() {
    if (this.timer) return;
    this.last = Date.now(); this.acc = 0;
    this.timer = setInterval(() => {
      const now = Date.now(); this.acc += Math.min(1000, now - this.last) / 1000; this.last = now;
      if (!this.conns.length) { this.acc = 0; if (now - this.emptySince > EMPTY) this.stop(); return; }
      while (this.acc >= TICK) { this.sim.step(); this.acc -= TICK; }
      for (const c of this.conns) c.budget = Math.min(40, c.budget + 2);
      this.frame++;
      if (this.sim.running) { this.idleSince = now; if (this.frame % 2 === 0) this.push(); }
      else {
        if (this.frame % 20 === 0) this.push();
        if (now - this.idleSince > (this.sim.phase === 'lobby' ? IDLE_LOBBY : IDLE_END)) { for (const c of [...this.conns]) { this.say(c, { a: 'no', why: 'Der Raum wurde geschlossen, weil länger nichts passiert ist.' }); c.ws.close(1000); } this.conns = []; this.stop(); }
      }
    }, 50);
  }
  private stop() { if (this.timer) clearInterval(this.timer); this.timer = null; this.sim = new Sim(); this.seats.clear(); }
}

/**
 * Briefkasten für Wünsche und Reklamationen und für die Ergebnisse des Leistungstests. Beides liegt in einer D1-Datenbank,
 * damit der Feedback-Job es mit SQL lesen und den Stand eintragen kann: neu, in arbeit, eingebaut oder abgelehnt.
 */
let tables = false;
async function mail(req: Request, db: D1Database): Promise<Response> {
  if (!tables) { await db.batch([db.prepare('CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY, typ TEXT NOT NULL, text TEXT NOT NULL, name TEXT, info TEXT, status TEXT NOT NULL, antwort TEXT, at INTEGER NOT NULL, who TEXT)'), db.prepare('CREATE INDEX IF NOT EXISTS feedback_at ON feedback (at)')]); tables = true; }
  if (req.method === 'GET') return Response.json((await db.prepare("SELECT typ, text, name, status, antwort, at FROM feedback WHERE typ != 'messung' ORDER BY at DESC LIMIT 12").all()).results);
  const raw = await req.text(); if (raw.length > 4000) return new Response('Zu lang', { status: 413 });
  let m: Record<string, unknown> | null; try { m = JSON.parse(raw); } catch { return new Response('Kein JSON', { status: 400 }); }
  const test = m?.typ === 'messung', typ = test ? 'messung' : m?.typ === 'reklamation' ? 'reklamation' : 'wunsch', text = test ? 'Leistungstest' : String(m?.text ?? '').trim().slice(0, 800), name = String(m?.name ?? '').trim().slice(0, 20), info = JSON.stringify(m?.info ?? {}).slice(0, 1400); if (text.length < 5) return new Response('Zu kurz', { status: 400 });
  // Höchstens fünf pro Stunde und Anschluss, 200 pro Tag insgesamt. Die IP-Adresse wird nur als Prüfsumme gespeichert.
  const now = Date.now(), who = await digest(req.headers.get('CF-Connecting-IP') ?? ''), n = await db.prepare('SELECT COUNT(CASE WHEN who = ?1 AND at > ?2 THEN 1 END) mine, COUNT(*) everyone FROM feedback WHERE at > ?3').bind(who, now - 3.6e6, now - 8.64e7).first<{ mine: number; everyone: number }>();
  if (!n || n.mine >= 5 || n.everyone >= 200) return new Response('Zu viele', { status: 429 });
  await db.prepare("INSERT INTO feedback (typ, text, name, info, status, at, who) VALUES (?, ?, ?, ?, 'neu', ?, ?)").bind(typ, text, name, info, now, who).run(); return Response.json({ ok: true });
}
const digest = async (v: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('irrwall ' + v)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url), m = url.pathname.match(/^\/ws\/([A-Z]{4})$/), feed = url.pathname === '/api/feedback';
    if (!m && !feed) return env.ASSETS.fetch(req);
    // Nur die eigene Seite darf Räume öffnen und Feedback schicken, sonst verbraucht jemand Fremdes euer Gratiskontingent.
    const origin = req.headers.get('Origin');
    if (origin && !(URL.canParse(origin) && new URL(origin).host === url.host)) return new Response('Nicht erlaubt', { status: 403 });
    if (feed) return req.method === 'GET' || req.method === 'POST' ? mail(req, env.DB) : new Response('Nur GET und POST', { status: 405 });
    if (!m) return new Response('Nicht gefunden', { status: 404 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1]), { locationHint: 'weur' }).fetch(req);
  },
} satisfies ExportedHandler<Env>;
