import { Board } from './scene.ts';
import type { Tool } from './scene.ts';
import { iconNow, iconSoon, stoneUrl } from './gfx/icons.ts';
import { order, idle } from './gfx/workshop.ts';
import { cast, tierOf } from './gfx/gegner.ts';
import { VOICES } from './voices.ts';
import { Governor, LEVELS } from './quality.ts';
import { bench, card, STAGES, FINE_NAMES } from './bench.ts';
import type { Reading, Verdict } from './bench.ts';
import { mailbox } from './feedback.ts';
import { Speaker } from './audio.ts';
import type { Kind } from './feedback.ts';
import { solo, server, room, newCode } from './net.ts';
import type { Session, RoomApi } from './net.ts';
import { Sim, encode, isBoss, asUnit, HOST_ONLY, unitDamage, ultDamage, unitRange, helpRange, hops, upgradeCost, buffsAt, colOf, rowOf } from '../shared/sim.ts';
import type { Command, Creep, Snapshot, UnitView } from '../shared/sim.ts';
import { SPEEDS, UNITS, WAVES, CREEPS, CREEP_KINDS, DIFFICULTY, MAX_LEVEL, RANKS, GIFT, SELL_RATE, MAX_PLAYERS, RACES, KING_CAP, HARVEST, GROWTH, FREEZE, LANE_SWARM, BREAK, EARLY_GOLD, ULT_TIME, ULT_WAIT, TOWN_EVERY, TOWN_PAY } from '../shared/config.ts';
import { TIPS } from './tips.ts';
import { because, button, headline, mirror, PLURAL } from './coach.ts';
import { advise, orders, TIP_REST } from '../shared/coach.ts';
import type { Advice } from '../shared/coach.ts';
import { W, H, MAPS, TOWN, ends, laterGates, mayBuild, solo as spot } from '../shared/maps.ts';
import type { RaceId, UnitKind, FolkKind, CreepKind, Difficulty } from '../shared/config.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const show = (id: string, on: boolean) => { $(id).hidden = !on; };
const store = { get: (k: string) => { try { return localStorage.getItem('irrwall-' + k) ?? ''; } catch { return ''; } }, set: (k: string, v: string) => { try { localStorage.setItem('irrwall-' + k, v); } catch { /* ohne Speicher spielbar */ } } };
const COLORS = ['#f2402e', '#2f8cf6', '#ffc02a', '#a955f2', '#1fc4c0', '#ff7ac0', '#f4f1ea', '#9a6432'];
/** Tasten für Palisade, die Ränge und das Haus. Der König kommt zuletzt. */
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8'];      // WASD bewegt die Kamera

let board: Board, ses: Session | null = null, snap: Snapshot | null = null, roomApi: RoomApi | null = null, diff: Difficulty = 1, /** Nummer des laufenden und des zuletzt bestellten Vorführspiels. */ demo = 0, wanted = 0;
declare const __BUILD__: string;
const isServer = !!document.querySelector('meta[name="irrwall-server"]');
const me = () => snap?.p[ses?.slot ?? -1];
const myRace = () => RACES[me()?.[6] ?? 0], kit = (): UnitKind[] => { const u = myRace().units; return ['wall', ...u.slice(0, 5), u[6], u[5]]; }, bg = (k: UnitKind) => (k === 'wall' ? '#8a6a3a' : RACES[UNITS[k].race].color);
/** Jede Figur heisst irgendwie und behält den Namen beim Umziehen. */
const firstName = (u: UnitView) => (u.kind === 'wall' ? '' : RACES[UNITS[u.kind].race].names[u.who]);
const text = (e: HTMLElement, v: string) => { if (e.textContent !== v) e.textContent = v; };
function el(tag: string, cls = '', ...kids: (Node | string)[]) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; }
/** Platzhalter, bis das Bild einer Figur fertig ist. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const pic = (kind: UnitKind | CreepKind, level = 1, owner = ses?.slot ?? 0) => { const i = document.createElement('img'), o = Math.max(0, owner), u = iconNow(kind, level, o); i.src = u ?? BLANK; if (!u) void iconSoon(kind, level, o).then(v => { i.src = v; }); i.alt = ''; i.draggable = false; return i; };
const svg = (d: string) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`; return t.content.firstChild!; };

// ---------- Vorausarbeiten ----------
/** Kleine Arbeiten für Pausen. Modelle und Bilder der Figuren entstehen dagegen im Hintergrund, siehe `gfx/workshop.ts`. */
let chores: (() => void)[] = [], busy = false;
function chore() { const f = chores.shift(); if (!f) { busy = false; return; } f(); idle(chore); }
const ready = new Set<string>(); let laid = 0, layT = 0;
function prepare(race: number, owner: number) { const key = race + ':' + owner; if (ready.has(key)) return; ready.add(key); const own = owner === ses?.slot; for (const l of [1, 2, 3]) for (const k of RACES[race].units) void (own ? iconSoon(k, l, owner, false) : order({ kind: k, level: l, owner, q: 0 })); }

/** Bestellt die Gegner einer Welle und legt sie ins Lager. `soon` heisst: Sie kommen gleich. */
async function foes(wave: number, soon = false) { await Promise.all(cast(wave).map(q => order({ kind: q.kind, level: 0, owner: q.tier, q: 0 }, soon))); board.stockFoes(wave); }

// ---------- Startbild: ein Vorführspiel im Hintergrund ----------
/** Der bisherige Kampf läuft weiter, bis alle Figuren des neuen gebaut sind. */
async function attract(solo = -1) {
  const mine = ++wanted; if (!board.menu) { demo++; board.menu = true; board.clearBoard(); }      // aus einer Partie zurück: das alte Feld weg
 
  const sim = new Sim(); sim.join('a'); sim.join('b'); sim.command(0, { k: 'start', diff: 2 }); sim.lay(1); sim.players.forEach(p => (p.gold = 99999));
  sim.players[0].race = solo < 0 ? demo % 4 : solo; sim.players[1].race = solo < 0 ? (demo + 2) % 4 : solo; const rows = [2, 5, 8, 15, 18, 21], G = sim.map.gates[0].rect;
  const ranks = [1, 2, 0, 4, 3, 6], had = [0, 0]; let i = 0;
  for (const [n, y] of rows.entries()) for (let c = G[0], gap = ends(sim.map, 0, y)[n % 2]; c <= G[2]; c++) if (c !== gap && !sim.map.base[c + y * W]) { const slot = c > (G[0] + G[2]) / 2 ? 1 : 0, cell = c + y * W; if (i++ % 2 === 0 || sim.command(slot, { k: 'build', cell, kind: RACES[sim.players[slot].race].units[ranks[had[slot]++ % 6]] })) sim.command(slot, { k: 'build', cell, kind: 'wall' }); if (i % 3) { sim.command(slot, { k: 'up', cell }); if (i % 5 < 2) sim.command(slot, { k: 'up', cell }); } }
  for (const [slot, cell] of [[0, spot(6, 11)], [1, spot(12, 11)]]) { sim.command(slot, { k: 'build', cell, kind: RACES[sim.players[slot].race].units[5] }); sim.command(slot, { k: 'up', cell }); }
  sim.wave = 7; sim.timer = 0; sim.lives = 9999; for (let i = 0; i < 160; i++) sim.step();
  await Promise.all([...sim.units.values()].map(u => (u.kind === 'wall' ? null : order({ kind: u.kind, level: u.level, owner: u.owner, q: 0 }, true).then(() => { if (mine === wanted) board.stock(u.kind as FolkKind, u.level, u.owner); })))); await Promise.all([foes(sim.wave, true), order({ kind: 'bones', level: 0, owner: 0, q: 0 }, true)]); if (mine !== wanted) return;
  const run = ++demo; board.menu = true; board.interval = 50; board.clearBoard(); board.apply(encode(sim));      // gleich zeigen, sonst malt ein leeres Bild den Weg neu
  const id = setInterval(() => { if (run !== demo) return clearInterval(id); if (document.hidden) return; sim.step(); if (sim.phase === 'build') { sim.wave = 7 + (sim.wave % 7); sim.timer = 0; void foes(sim.wave + 1 > 13 ? 7 : sim.wave + 1); } if (!sim.running) { clearInterval(id); return void attract(solo); } board.apply(encode(sim)); }, 50);
}

// ---------- Sitzung ----------
function begin(s: Session) { ses?.leave(); ses = s; $('pause').classList.remove('on'); show('pauseSign', false); snap = null; lastPhase = ''; board.interval = s.interval; s.onStatus = (t, fatal) => { if (fatal) { home(); $('note').textContent = t; } else if (t) toast(t, true); }; s.onSnap = onSnap; }
let page = '-';
function section(id: 'home' | 'lobby' | 'end' | '') { if (id === page) return; page = id; feedOpen(false); giftClose(); show('menu', !!id); for (const k of ['home', 'lobby', 'end']) show(k, k === id); show('hud', !id); void wake(!id); }
function home() { if (speaker.s) speaker.s.mood = { ...speaker.s.mood, phase: 'menu', boss: false }; tonPhase = ''; ses?.leave(); ses = null; snap = null; setTool(null); section('home'); void attract(); }
let testing = false, halt = false, moving = -1, keyRace = '', lastWave = 0, lastPhase = '', keyMates = '', keyInfo = '', keyCard = '';
function onSnap(s: Snapshot) {
  const before = snap; snap = s; if (!ses) return; board.mySlot = Math.max(0, ses.slot); board.interval = ses.interval;
  tune(s); s.p.forEach((p, i) => { prepare(p[6], i); if (p[3]) speaker.voices(p[6]); }); if (s.ph === 'lobby') { if (lastPhase !== 'lobby') { keyRace = ''; const v = store.get('volk'); if (v) send({ k: 'race', r: +v }); } drawLobby(s); lastPhase = s.ph; return; }
  if ((s.ph === 'build' || s.ph === 'wave') && $('hud').hidden) { if (testing) halt = true; show('bench', false); gov.enter(); demo++; wanted++; board.clearBoard(); board.menu = false; section(''); show('pause', ses.kind === 'solo'); show('viewBtn', true); keyMates = keyInfo = keyCard = ''; lastWave = 0; inset(); board.apply(s); board.arrive(ses.slot); warned = 0; advice = null; coachKey = ratKey = ''; tipAt = -9; setTool(kit()[1]); doors = 0; toast(s.mp === TOWN ? (MAPS[TOWN].town!.gates[ses.slot] ? `Du verteidigst ${MAPS[TOWN].town!.gates[ses.slot]}. Vor der Altstadt bauen alle.` : 'Alle Tore sind vergeben. Du darfst überall bauen und verteidigst die Altstadt.') : s.mp > 1 && ses.slot < MAPS[s.mp].gates.length ? 'Du baust auf deiner Bahn zwischen den Fahnen. Im Feld vor der Quelle bauen alle.' : `${TIPP} neben den Weg und stelle deine ersten Leute auf.`); }
  else board.apply(s); overflow(s);
  if (!before || lastWave !== s.w) { if (s.w > 1 && lastWave) toast(`Welle ${s.w - 1} geschafft`); lastWave = s.w; newDoors(s); void foes(s.w, true).then(() => { for (const g of WAVES[s.w]?.groups ?? []) void iconSoon(g.kind, tierOf(g.kind, s.w + 1), 0, false); return foes(s.w + 1); }); }
  drawHud(s); if ((s.ph === 'won' || s.ph === 'lost') && lastPhase !== s.ph) setTimeout(() => snap && (snap.ph === 'won' || snap.ph === 'lost') && drawEnd(snap), 1300); lastPhase = s.ph; if (page === 'end' && s.st && !$('stats').firstChild) drawEnd(s);
}
/** Meldet einmal pro Welle und Bahn, dass Gegner ins gemeinsame Feld kommen. */
let warned = 0, doors = 0;
/** Was auf dieser Karte verteidigt wird. */
const home1 = () => (board.map.town ? 'Altstadt' : 'Quelle'), und = (l: string[]) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' und ' + l.at(-1) : l[0] ?? '');
const gatesOf = (og: number) => (board.map.town?.gates ?? []).filter((_, i) => og & (1 << i));
/** Auf einer Stadtkarte gehen mit der Zeit weitere Tore auf. Das kündigt das Spiel in der Baupause an. */
function newDoors(s: Snapshot) { const more = gatesOf(s.og & ~doors); if (doors && more.length && s.mp === TOWN && s.w > 1) toast(`Achtung, jetzt kommen sie auch aus ${und(more)}!`, true); else if (s.mp === TOWN && s.w % TOWN_EVERY === 0) { const m = MAPS[TOWN], next = laterGates(m, m.gates.map((_, i) => i).filter(i => s.p[i]?.[3])).find(i => !(s.og & (1 << i))); if (next !== undefined) toast(`Ab Welle ${s.w + 1} kommen sie auch aus ${m.town!.gates[next]}. Die Stadt zahlt allen ${TOWN_PAY(s.w)} Gold.`, true); }
  doors = s.mp === TOWN ? s.og : 0; }
function overflow(s: Snapshot) {
  if (s.ph !== 'wave') { warned = 0; return; } if (s.mp < 2) return;
  s.p.forEach((p, i) => { if (!p[7] || warned & (1 << i)) return; warned |= 1 << i; toast(i === ses!.slot ? `Bei dir kommen Gegner durch. Fangt sie vor der ${home1()} ab!` : `Bei ${p[0]} kommen Gegner durch. Fangt sie vor der ${home1()} ab!`, true); });
}
/** Finger statt Maus. `handy` ist ein kleiner Bildschirm, Tablets behalten die grosse Oberfläche. */
const touch = matchMedia('(pointer: coarse)').matches, TIPP = touch ? 'Tippe' : 'Klicke';
const small = () => touch && (Math.min(innerWidth, innerHeight) < 560 || innerWidth < 1000);
/** Stellt die Oberfläche auf Gerät und Lage ein. Beim Handy liegt die Baukarte quer rechts am Daumen und hoch unten. */
function layout() {
  const h = small(), c = document.body.classList, tall = innerHeight > innerWidth; c.toggle('touch', touch); c.toggle('handy', h); c.toggle('quer', h && !tall); c.toggle('hoch', h && tall); text($('menuBtn'), h ? 'Spiel verlassen' : 'Menü'); text($('pauseHint'), touch ? 'Bauen geht weiter. Antippen macht weiter.' : 'Bauen geht weiter. P oder Klick macht weiter.'); if (board) { board.handy = h; inset(); board.relayout(); }
}
function inset() {
  if (!board) return; const none = { top: 0, bottom: 0, left: 0, right: 0 }; if ($('hud').hidden) { board.insets = none; return; } const b = $('console').getBoundingClientRect();
  if (!small()) { board.insets = { ...none, top: innerWidth > 760 ? 74 : 120, bottom: b.height - 6 }; return; }
  board.insets = innerHeight > innerWidth ? { ...none, top: snap && snap.p.length > 1 ? 98 + 32 * Math.ceil(snap.p.length / 4) : 88, bottom: innerHeight - b.top } : { ...none, top: 40, left: 44, right: innerWidth - b.left }; document.body.style.setProperty('--foot', innerHeight - b.top + 'px'); document.body.style.setProperty('--rail', innerWidth - b.left + 'px');
}

// ---------- Anzeige ----------
const trait = (k: CreepKind) => (CREEPS[k].fly ? 'fliegt' : isBig(k) ? 'Boss' : CREEPS[k].armor ? 'gepanzert' : CREEPS[k].speed > 2 ? 'schnell' : k === 'imp' ? 'Schwarm' : 'zu Fuss'), isBig = (k: CreepKind) => isBoss(k);
const plural = (k: CreepKind) => PLURAL[k];
function drawHud(s: Snapshot) {
  const mine = me(), gold = mine?.[1] ?? 0, build = s.ph === 'build', on = s.p.filter(p => p[3]).length, ready = s.p.filter(p => p[2]).length, b = $('go');
  text($('waveNo'), `Welle ${s.w} von ${WAVES.length}`); text($('waveTitle'), WAVES[s.w - 1].title); text($('lives'), String(s.lv)); text($('gold'), String(gold)); b.hidden = !build; b.classList.toggle('ok', !!mine?.[2]); text($('goText'), !mine?.[2] ? (on > 1 ? 'Ich bin bereit' : 'Welle starten') : on > 1 ? `Bereit, ${ready} von ${on}` : 'Bereit'); text($('goTime'), String(s.tm)); b.title = on > 1 ? `Sind alle bereit, beginnt die Welle sofort. Für je ${EARLY_GOLD} gesparte Sekunden bekommt jeder 1 Gold.` : `Startet die Welle sofort. Für je ${EARLY_GOLD} gesparte Sekunden bekommst du 1 Gold.`;
  { const a = $('auto'), yes = !!mine?.[8], n = s.p.filter(p => p[3] && p[8]).length; a.hidden = !(build || s.ph === 'wave') || s.w >= WAVES.length; a.setAttribute('aria-checked', String(yes)); text($('autoText'), !yes ? 'aus' : on > 1 ? `${n} von ${on}` : 'an'); a.title = `${on > 1 ? 'An: Nach jeder Welle bist du automatisch bereit. Haben das alle an, gibt es keine Pausen mehr.' : 'An: Jede Welle beginnt sofort nach der letzten, ohne Pause.'} Für jede gesparte Pause gibt es ${Math.floor(BREAK / EARLY_GOLD)} Gold.`; }
  const km = s.p.length < 2 ? '-' : JSON.stringify(s.p.map(p => [...p.slice(0, 4), p[7]])) + ses!.slot;
  if (km !== keyMates) { keyMates = km; $('mates').replaceChildren(...(s.p.length < 2 ? [] : s.p.map((p, i) => { const mineToo = i === ses!.slot, bt = el('button', (p[3] ? '' : 'off') + (p[2] ? ' rdy' : ''), el('i'), el('span', '', mineToo ? 'Du' : p[0]), el('em', '', String(p[1])), ...(p[7] ? [el('b', 'over', '+' + p[7])] : [])); bt.style.setProperty('--c', COLORS[i]); if (!mineToo) { bt.title = `Gold schenken${p[7] ? `. ${p[7]} Gegner sind aus dieser Bahn ins gemeinsame Feld gekommen` : ''}`; bt.onclick = () => giftOpen(i); } else { const own = `Dein Gold: ${p[1]}.${p[7] ? ` ${p[7]} Gegner sind aus deiner Bahn ins gemeinsame Feld gekommen.` : ''}`; bt.title = own; if (touch) bt.onclick = () => toast(own); } return el('li', '', bt); }))); }
  { const q = $<HTMLButtonElement>('speed'), mayI = mySpeed(); text($('speedNo'), s.sp + '×'); q.classList.toggle('on', s.sp > 1); q.setAttribute('aria-disabled', String(!mayI)); q.title = mayI ? 'Tempo der Welle: 1×, 2× oder 4× (Taste T)' : 'Das Tempo bestimmt, wer den Raum eröffnet hat'; }
  drawInfo(s, gold); drawCard(s, gold); drawMap(s); coachLook(s);
}
// ---------- Tipps ----------
/** Rät auf Wunsch zum nächsten Schritt und sagt, wieso. Gerechnet wird nur, wenn sich die Lage geändert hat, und nie mitten in einem Bild. */
let coachOn = store.get('trainer') === '1', advice: Advice | null = null, coachKey = '', coachAt = 0, coachBusy = false, ratKey = '', tipAt = -9, tipDone = false;
function coachLook(s: Snapshot) {
  if (!coachOn || coachBusy || !ses) return; const now = performance.now(), key = [s.mp, s.ph, s.w, s.bv, s.og, me()?.[2], s.p.map(p => p[3]).join('')].join(), gold = me()?.[1] ?? 0;
  if (key === coachKey && now - coachAt < 1500) return drawRat(s, gold); if (now - coachAt < 250) return; coachKey = key; coachAt = now; coachBusy = true;
  idle(() => { coachBusy = false; if (!coachOn || !snap || !ses || $('hud').hidden) return; const wave = snap.w, rest = wave - tipAt; if (rest < 0) tipAt = -9; advice = advise(mirror(snap), ses.slot, advice, rest === 0 ? tipDone : rest > 0 && rest < TIP_REST); if (advice?.act === 'row' && wave !== tipAt) { tipAt = wave; tipDone = false; } drawRat(snap, me()?.[1] ?? 0); });
}
function drawRat(s: Snapshot, gold: number) {
  const a = advice, why = a ? because(a, { wave: s.w, fight: s.ph === 'wave', alone: s.p.filter(p => p[3]).length < 2 }) : '', late = s.ph !== 'build' && s.ph !== 'wave', poor = !!a && a.act !== 'row' && a.cost > gold, key = a && !late ? [a.act, a.kind, a.cells.join('.'), a.level, poor, why].join() : '-'; if (a && poor) text($('ratGo'), `Dir fehlen ${a.cost - gold} Gold`); if (key === ratKey) return; ratKey = key;
  board.mark(a && !late ? a.cells : []); show('rat', !!a || late === false); if (!a || late) { $('ratPic').replaceChildren(); text($('ratHead'), 'Gerade nichts zu tun'); text($('ratWhy'), 'Spar dein Gold, im Moment lohnt sich kein Kauf.'); show('ratGo', false); return; }
  const go = $<HTMLButtonElement>('ratGo'); show('ratGo', true); go.disabled = poor; if (!poor) go.replaceChildren(el('kbd', '', 'R'), button(a)); const what = a.act === 'row' ? 'wall' : a.kind; $('ratPic').replaceChildren(pic(what, Math.max(1, what === 'wall' ? 1 : a.level))); $('ratPic').style.setProperty('--pc', bg(what)); text($('ratHead'), headline(a, gold)); text($('ratWhy'), why);
}
function coachSet(on: boolean) { coachOn = on; store.set('trainer', on ? '1' : '0'); advice = null; coachKey = ratKey = ''; coachAt = 0; document.body.classList.toggle('rat', on); $('coachBtn').classList.toggle('on', on); $('coachBtn').setAttribute('aria-pressed', String(on)); show('rat', false); if (!board) return; board.mark([]); if (on && snap && !$('hud').hidden) coachLook(snap); }
/** Führt den Rat aus, mit denselben Befehlen wie von Hand. */
function coachDo() { const a = advice; if (!coachOn || !a || !snap) return; if (a.act === 'row') { tipDone = true; advice = null; coachKey = ''; setTool('wall'); return; } if (a.cost > (me()?.[1] ?? 0)) return; setTool(null); for (const c of orders(a)) send(c); if (a.act === 'build') { const k = a.kind as FolkKind; setTimeout(() => speak(a.cells[0], k), 180); } advice = null; coachKey = ''; }
/** Fährt mit der Kamera zur empfohlenen Stelle. */
function coachShow() { const c = advice?.cells[0]; if (c === undefined) return; const [c0, r0, c1, r1] = board.map.rect; board.look(rowOf(c) - (r0 + r1) / 2, colOf(c) - (c0 + c1) / 2); }
/** Fragt zuerst, wie viel Gold jemand bekommen soll. */
let giftTo = -1; const giftSum = () => $<HTMLInputElement>('giftSum');
function giftOpen(to: number) {
  const p = snap?.p[to], gold = me()?.[1] ?? 0; if (!p) return; if (gold < 1) return toast('Du hast gerade kein Gold zum Schenken.', true); giftTo = to; show('gift', true); text($('giftName'), `Wie viel Gold für ${p[0]}?`); giftSum().max = String(gold); giftSum().value = String(Math.min(GIFT, gold));
  $('giftQuick').replaceChildren(...[20, 50, 100, 200].map(v => { const b = el('button', '', String(v)) as HTMLButtonElement; b.type = 'button'; b.disabled = v > gold; b.onclick = () => { giftSum().value = String(v); }; return b; }), (() => { const b = el('button', '', 'Alles') as HTMLButtonElement; b.type = 'button'; b.onclick = () => { giftSum().value = String(me()?.[1] ?? 0); }; return b; })()); if (!touch) { giftSum().focus(); giftSum().select(); }
}
const giftClose = () => { giftTo = -1; show('gift', false); };
/** Was die Werte bedeuten. Am Computer erscheint es beim Darüberfahren, auf dem Handy beim Tippen auf die Figur. */
const MEANS: Record<string, string> = {
  Schaden: 'So viel Leben kostet ein Treffer. Rüstung schluckt einen Teil davon.', Angriffe: 'So oft greift die Figur pro Sekunde an.', Reichweite: 'So viele Felder weit greift die Figur an. Eine Palisade ist ein Feld breit.',
  Ziele: 'Diese Gegner kann die Figur angreifen. Harpyien sind in der Luft, alle anderen am Boden.', Ernte: 'So viel Gold bringt sie nach einer Welle. Der Betrag steigt jedes Mal, bis zum Höchstwert.',
  'Steht auf': 'So viele Tote stehen in der Reichweite als Skelett auf, wenn der Schattenhof sie getötet hat.', 'Hilft im Umkreis': 'So viele Felder weit hilft der König seinen Nachbarn.', Umkreis: 'So viele Felder weit wirkt das Haus.',
  'Rüstung weg': 'So viel Rüstung verlieren Gegner, die im Umkreis brennen.', Wachstum: 'So viel schneller wachsen die Nachbarn, und so viel mehr Schaden machen sie höchstens.', 'Friert ein nach': 'Nach so vielen Treffern des Firnvolks steckt ein Gegner im Eis.',
  Skelette: 'So oft schlagen Skelette zusätzlich zu, wenn sie im Umkreis aufstehen.', 'Spezialattacke lädt': 'So viel schneller laden die Nachbarn ihre Spezialattacke.',
};
/** Die Erklärungen zu den Werten einer Figur, für Geräte ohne Maus. */
const legend = (st: HTMLElement) => [...st.querySelectorAll<HTMLElement>('span')].filter(e => e.title && !['Schaden', 'Angriffe', 'Ziele'].includes(e.dataset.n!)).map(e => el('p', 'leg', el('b', '', e.dataset.n!), ' ' + e.title));
const nf = (v: number) => v.toFixed(1).replace('.', ',');
function stats(k: UnitKind, l: number, next = false) {
  const d = UNITS[k], box = el('div', 'st'); if (!d.dmg && !d.help) return box; const add = (n: string, a: string, b?: string) => { const e = el('span', '', n + ' ', el('b', '', a), ...(b && b !== a ? [' ', el('em', '', '→ ' + b)] : [])); e.title = MEANS[n] ?? ''; e.dataset.n = n; box.append(e); }, up = next && l < MAX_LEVEL, R = Math.round;
  const row = (n: string, f: (q: number) => string) => add(n, f(l), up ? f(l + 1) : undefined), h = d.help, many = (n: number) => (n === 1 ? 'jeder' : `jeder ${['', '', 'zweite', 'dritte'][n]}`), pc = (v: number) => `${R(v * 100)} %`;
  if (d.rank === 6) { row('Umkreis', q => nf(helpRange(k, q))); if (h?.melt) row('Rüstung weg', q => pc(h.melt![q - 1])); if (h?.grow) row('Wachstum', q => `×${h.grow![q - 1]}, bis +${pc(h.full![q - 1])}`); if (h?.reach) row('Reichweite', q => '+' + nf(h.reach![q - 1])); if (h?.frost) row('Friert ein nach', q => `${h.frost![q - 1]} Treffern`); if (h?.bones) row('Skelette', q => `+${h.bones![q - 1]} Schläge`); if (h?.charge) row('Spezialattacke lädt', q => '+' + pc(h.charge![q - 1])); return box; }
  row('Schaden', q => String(R(unitDamage(k, q)))); add('Angriffe', nf(1 / d.cd) + '/s'); if (!d.summon) row('Reichweite', q => nf(unitRange(k, q))); if (d.chain) row('Trifft', q => `${hops(k, q)} nacheinander`); else if (d.line) add('Trifft', 'alle in einer Reihe'); else if (d.cone) add('Trifft', 'alle im Kegel'); else if (d.nova) add('Trifft', 'alle rundherum'); else if (d.splash) add('Trifft', 'eine Fläche');
  if (d.harvest) row('Ernte', q => `${d.harvest * q} bis ${HARVEST.max * q} Gold`); if (h?.rise) row('Steht auf', q => many(h.rise![q - 1]) + ' Tote'); if (h && d.rank === 5 && !h.rise) add('Hilft im Umkreis', nf(helpRange(k, l)), up ? nf(helpRange(k, l + 1)) : undefined); add('Ziele', d.air && d.ground ? (d.airBonus ? 'Boden, Luft doppelt' : 'Boden und Luft') : 'nur Boden'); return box;
}
/** Was Häuser und König einer Figur gerade geben. */
function buffLine(t: UnitView) {
  const d = UNITS[t.kind]; if (!d.dmg) return []; const b = buffsAt(t.cell, board.units, board.map), l: string[] = [], pc = (v: number) => `${Math.round(v * 100)} %`;
  if (b.dmg) l.push(`+${pc(b.dmg)} Schaden`); if (b.reach) l.push(`+${nf(b.reach)} Reichweite`); if (b.charge && t.level >= d.ult.from) l.push(`Spezialattacke lädt ${pc(b.charge)} schneller`); if (b.frost && d.race === 2 && b.frost < (d.frost || FREEZE.hits)) l.push(`friert nach ${b.frost} Treffern ein`); if (b.hop && d.chain) l.push(`trifft ${b.hop} Gegner mehr`); if (b.grow) l.push(`wächst ${b.grow}-mal so schnell`);
  const high = !!board.map.high[t.cell], out: Node[] = l.length ? [el('p', 'buff', (high ? 'Steht erhöht' + (l.length > 2 ? ' und wird verstärkt: ' : ': ') : 'Verstärkt: ') + l.join(', '))] : []; if (t.grown) out.push(el('p', 'buff', `Gewachsen: +${pc(t.grown * GROWTH.step)} Schaden`)); return out;
}
const ultLine = (k: UnitKind, l: number) => { const u = UNITS[k].ult; return u.hits ? [el('p', 'ult' + (l >= u.from ? '' : ' off'), el('b', '', u.name), ' ' + u.info + (l >= u.from ? '' : ` Ab Stufe ${u.from}.`))] : []; };
/** Was die nächste Stufe bringt. */
const up2 = (t: UnitView) => (t.kind !== 'wall' && t.level < MAX_LEVEL ? UNITS[t.kind].ups[t.level - 1] : '');
const LOAD = `Sie lädt, solange die Figur angreift, und ist nach rund ${ULT_TIME} Sekunden bereit. ${ULT_WAIT} Sekunden später löst sie von selbst aus.`;
/** Was da kommt: Werte in dieser Welle, bei dieser Schwierigkeit und Personenzahl, dazu wer aus dem eigenen Volk hilft. Alles aus den Regeln gerechnet. */
function aboutFoe(k: CreepKind, n: number): Node[] {
  const d = CREEPS[k], f = mirror(snap!).foe(k, n), st = el('div', 'st'), add = (a: string, b: string) => st.append(el('span', '', a + ' ', el('b', '', b))), big = isBig(k), quick = d.speed > 2, swarm = n > 12, part = `${Math.round(d.armor * 100)} %`, p: string[] = [];
  add('Leben', zahl(f.hp)); add('Rüstung', d.armor ? part : 'keine'); add('Tempo', `${nf(d.speed)} Felder pro Sekunde`); if (f.gold) add('Bringt', `${f.gold < 10 && f.gold % 1 ? nf(f.gold) : zahl(f.gold)} Gold`); add('Kostet beim Durchkommen', `${d.lives} Leben`);
  if (d.fly) p.push('Fliegt über Palisaden hinweg. Viele Figuren treffen nur am Boden.'); if (d.armor) p.push(`Die Rüstung schluckt ${part} von jedem Treffer. Ritter, Magier und Könige schlagen zum Teil hindurch.`); if (big) p.push('Einfrieren und Bremsen wirken nur schwach.'); if (quick) p.push('Läuft viel schneller als die anderen.'); if (!d.fly && swarm) p.push('Kommt in einer grossen Gruppe, dicht hintereinander.'); if (!p.length) p.push('Geht zu Fuss und hat keine Rüstung.');
  const own = myRace().units.map(u => UNITS[u]), good = own.filter(u => (d.fly ? u.air : d.armor ? u.ground && u.pierce >= 0.5 || !!u.help?.melt : swarm || quick ? u.ground && !!(u.splash || u.cone || u.nova || u.line || u.chain || u.summon) : false)).map(u => u.name);
  return [el('div', 'name', d.name), st, ...p.map(t => el('p', '', t)), ...(good.length ? [el('p', 'buff', `Dagegen helfen bei dir: ${und(good)}.`)] : [])];
}
function drawInfo(s: Snapshot, gold: number) {
  const t = board.units.find(q => q.cell === board.selected); if (board.selected >= 0 && !t) { board.selected = -1; board.aim(); } void gold;
  const fill = $('info').querySelector<HTMLElement>('.fill'); if (t && fill) { fill.style.width = t.energy * 100 + '%'; fill.parentElement!.classList.toggle('full', t.energy > 0.99); }
  const key = t ? ['t', t.cell, t.kind, t.level, t.owner, s.bv].join() : 'w' + s.w + s.ph + s.p.map(p => p[3]).join(''); if (key === keyInfo) return; keyInfo = key; const box = $('info');
  if (t) {
    const d = UNITS[t.kind], p = el('div', 'port', pic(t.kind, t.level, t.owner)), folk = t.kind !== 'wall'; p.style.setProperty('--pc', bg(t.kind)); const who = s.p.length > 1 && t.owner !== ses!.slot ? `Gehört ${s.p[t.owner]?.[0]}. ` : '', has = t.level >= d.ult.from;
    if (has) { const bar = el('div', 'bar', el('div', 'fill')); bar.title = `So weit ist «${d.ult.name}» geladen. ${d.ult.info}`; p.append(bar); } if (touch) explain(p, () => { const st = stats(t.kind, t.level, true); return [el('div', 'name', d.name), el('p', '', d.info), ...(up2(t) ? [el('p', '', el('b', '', `Stufe ${t.level + 1}: `), up2(t))] : []), st, ...legend(st), ...(has ? [...ultLine(t.kind, t.level), el('p', '', LOAD)] : [])]; }); box.replaceChildren(p, el('div', '', el('div', 'name', ...(folk ? [el('span', 'rank', `Stufe ${t.level} von ${MAX_LEVEL}`), `${firstName(t)}, ${d.name}`] : [d.name])), el('div', 'desc', who + d.info), stats(t.kind, t.level, true), ...buffLine(t))); box.classList.remove('eng'); if (!small() && (box.lastElementChild as HTMLElement).offsetHeight > box.clientHeight - 10) box.classList.add('eng'); return;
  }
  const w = WAVES[s.w - 1]; box.replaceChildren(el('div', '', el('div', 'name', (s.ph === 'build' ? 'Nächste Welle' : 'Im Anmarsch') + (s.mp === TOWN ? (s.og === 63 ? ' aus allen Stadtteilen' : ` aus ${und(gatesOf(s.og))}`) : s.mp > 1 ? ' aus jedem Tor' : '')), (() => { const n = el('div', 'next'); n.style.marginTop = '9px'; const many = s.mp > 1 && s.p.filter((p, i) => p[3] && i < MAPS[s.mp].gates.length).length > 1; for (const g of w.groups) { const foe = el('button', 'foe', el('div', '', pic(g.kind, tierOf(g.kind, s.w), 0), el('b', '', '×' + (s.mp === TOWN ? townHeads(s, g.n) : many ? LANE_SWARM(g.n) : g.n))), el('strong', '', g.n > 1 ? plural(g.kind) : CREEPS[g.kind].name), el('small', '', trait(g.kind))); explain(foe, () => aboutFoe(g.kind, g.n)); n.append(foe); } return n; })()));
}
/** So viele kommen auf der Stadtkarte insgesamt, verteilt auf alle offenen Tore. */
function townHeads(s: Snapshot, n: number) { const on = Math.max(1, s.p.filter(p => p[3]).length); return on * (on > 1 ? LANE_SWARM(n) : n); }
function sellFor(t: UnitView) { let v = UNITS[t.kind].cost; if (t.kind === 'wall') return v; for (let l = 1; l < t.level; l++) v += upgradeCost(t.kind, l); return t.fresh ? v : Math.floor(v * SELL_RATE); }
/** Ohne Maus gibt es keine Erklärung beim Darüberfahren, darum steht auf den Knöpfen, was sie tun. */
const NAMES: Record<string, string> = { upBtn: 'Ausbauen', ultBtn: 'Spezial', moveBtn: 'Umziehen', sellBtn: 'Entlassen', pingBtn: 'Zeigen', backCard: 'Zurück' };
function drawCard(s: Snapshot, gold: number) {
  const t = board.units.find(q => q.cell === board.selected), up = t ? upgradeCost(t.kind, t.level) : 0, own = t && (t.owner === ses!.slot || !s.p[t.owner]?.[3]), mine = board.units.filter(u => u.owner === ses!.slot), ready = mine.filter(u => u.energy > 0.99).length, K = kit(), full = K.map(k => k !== 'wall' && UNITS[k].rank === 5 && mine.filter(u => u.kind === k).length >= KING_CAP), fulls = full.map(Number).join('');
  const key = t ? ['t', t.cell, t.kind, t.level, t.fresh, gold >= up, own, s.ph, t.energy > 0.99, ...(t.kind === 'wall' ? K.map(k => +(gold >= UNITS[k].cost)) : []), fulls].join() : 'b' + K.map(k => +(gold >= UNITS[k].cost)).join('') + board.tool + s.p.length + '.' + fulls + Math.min(ready, 9); if (key === keyCard) return; keyCard = key; const c = $('card'); if (!touch && tipOf === 'card') tip(null);
  const cell = (k: string, body: Node, f: () => void, o: { em?: string; bc?: string; cls?: string; id?: string; tip?: () => Node[]; off?: string } = {}) => { const b = el('button', o.cls ?? '', el('kbd', '', k), body) as HTMLButtonElement; if (o.em) b.append(el('em', '', o.em)); if (touch && o.id && NAMES[o.id]) b.append(el('small', '', NAMES[o.id])); if (o.bc) b.style.setProperty('--bc', o.bc); if (o.id) b.id = o.id; if (o.off) b.setAttribute('aria-disabled', 'true'); let long = 0, read = false;      // nie `disabled`: Gesperrte Knöpfe melden kein Darüberfahren und blieben ohne Erklärung
    b.onclick = () => { if (read) { read = false; return; } if (!o.off) return f(); if (touch && o.tip) tip(o.tip(), 12, 'held'); else toast(o.off, true); };
    if (o.tip && !touch) { b.onmouseenter = () => tip(o.tip!(), 0, 'card'); b.onmouseleave = () => { if (tipOf === 'card') tip(null); }; }
    if (o.tip && touch) { b.onpointerdown = () => { read = false; long = window.setTimeout(() => { read = true; navigator.vibrate?.(12); tip(o.tip!(), 12, 'held'); }, 420); }; b.onpointerup = b.onpointercancel = b.onpointerleave = () => clearTimeout(long); b.oncontextmenu = e => e.preventDefault(); } return b; };
  const list: Node[] = [], buyable = (k: UnitKind, i: number, price: number, f: () => void, on = false) => cell(KEYS[i], pic(k), f, { id: 'b-' + k, em: full[i] ? 'steht' : String(price), bc: bg(k), cls: (gold < price || full[i] ? 'poor ' : '') + (on ? 'on ' : '') + (i === 7 ? 'king' : ''), tip: () => about(k) });
  const spark = 'M13 2 4 14h7l-1 8 10-13h-7z';
  if (t) {
    if (up) list.push(cell('E', pic(t.kind, t.level + 1, t.owner), () => gold >= up ? send({ k: 'up', cell: t.cell }) : toast(`Dafür fehlen dir ${up - gold} Gold.`, true), { id: 'upBtn', em: String(up), bc: '#4fa83a', cls: 'wide' + (gold < up ? ' poor' : ''), tip: () => [el('span', 'cost', String(up)), el('div', 'name', `Ausbau auf Stufe ${t.level + 1}`), el('p', '', UNITS[t.kind].ups[t.level - 1]), stats(t.kind, t.level, true), ...ultLine(t.kind, t.level + 1)] }));
    if (own && t.level >= UNITS[t.kind].ult.from) list.push(cell('F', svg(spark), () => send({ k: 'ult', cell: t.cell }), { id: 'ultBtn', bc: bg(t.kind), cls: t.energy > 0.99 ? 'hot' : '', off: t.energy > 0.99 ? '' : 'Diese Spezialattacke lädt noch.', tip: () => [el('div', 'name', UNITS[t.kind].ult.name), el('p', '', UNITS[t.kind].ult.info), el('p', '', `${UNITS[t.kind].ult.hits > 1 ? UNITS[t.kind].ult.hits + ' Treffer mit je' : 'Ein Treffer mit'} ${Math.round(ultDamage(t.kind, t.level))} Schaden.`), el('p', '', LOAD)] }));
    if (own && t.kind !== 'wall' && s.ph === 'build' && t.owner === ses!.slot) list.push(cell('G', svg('M12 3v18M3 12h18M12 3 9 6M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3'), () => { const c0 = t.cell; setTool(t.kind); moving = c0; toast(`${TIPP} auf den neuen Platz.`); }, { id: 'moveBtn', bc: '#2a9f8a', tip: () => [el('div', 'name', 'Umziehen'), el('p', '', 'Stellt die Figur auf ein anderes Feld. Das kostet nichts, geht aber nur in der Baupause.')] }));
    if (own) list.push(cell('X', svg('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'), () => send({ k: 'sell', cell: t.cell }), { id: 'sellBtn', em: '+' + sellFor(t), bc: '#b83a3a', tip: () => [el('span', 'cost', '+' + sellFor(t)), el('div', 'name', t.kind === 'wall' ? 'Abreissen' : 'Entlassen'), el('p', '', t.kind === 'wall' ? 'Du bekommst den ganzen Preis zurück.' : t.fresh ? 'Du hast sie erst in dieser Baupause aufgestellt und bekommst alles zurück.' : 'Du bekommst drei Viertel von dem zurück, was Kauf und Ausbau gekostet haben.')] }));
    if (touch) list.push(cell('', svg('M15 5l-7 7 7 7'), () => { board.selected = -1; setTool(null); }, { id: 'backCard', bc: '#5a6494' }));
    if (t.kind === 'wall') K.forEach((k, i) => { if (i) list.push(buyable(k, i, UNITS[k].cost, () => place(t.cell, k, gold))); });
  } else {
    K.forEach((k, i) => list.push(buyable(k, i, UNITS[k].cost, () => setTool(board.tool === k ? null : k), board.tool === k)));
    list.push(cell('F', svg(spark), () => send({ k: 'ult' }), { id: 'ultBtn', em: ready ? '×' + ready : '', bc: '#c8408a', cls: ready ? 'hot' : '', off: ready ? '' : 'Gerade ist keine Spezialattacke bereit.', tip: aboutUlts }));
    if (s.p.length > 1) list.push(cell('G', svg('M6 21V4M6 4c5-3 7 3 12 0v9c-5 3-7-3-12 0'), () => { setTool(board.tool === 'ping' ? null : 'ping'); }, { id: 'pingBtn', bc: '#2a9f8a', cls: board.tool === 'ping' ? 'on' : '', tip: () => [el('div', 'name', 'Stelle zeigen'), el('p', '', `${TIPP} aufs Feld. Alle sehen dort eine Lichtsäule in deiner Farbe.`)] }));
  }
  const used = list.reduce((a, n) => a + ((n as HTMLElement).classList.contains('wide') ? 2 : 1), 0); for (let i = used; i < 10; i++) list.push(el('div', 'slot')); c.replaceChildren(...list);
}
/** Der Knopf für alle Spezialattacken. Er ist meistens gesperrt, darum sagt er auch, woran es gerade fehlt. */
function aboutUlts(): Node[] {
  const l = board.units.filter(u => u.owner === ses!.slot && u.level >= UNITS[u.kind].ult.from), n = l.filter(u => u.energy > 0.99).length;
  return [el('div', 'name', 'Spezialattacken'), el('p', '', 'Besonders starke Angriffe, die sich erst aufladen müssen. Könige haben sie sofort, Ritter und Magier ab Stufe 3.'), el('p', '', `Sie laden, solange eine Figur angreift, und sind nach rund ${ULT_TIME} Sekunden bereit. Der Knopf löst alle bereiten auf einmal aus. Sonst geschieht das ${ULT_WAIT} Sekunden später von selbst.`), el('p', 'buff', !l.length ? 'Du hast noch keine Figur mit Spezialattacke.' : n ? `Bereit: ${n} von ${l.length}.` : 'Gerade lädt noch alles.')];
}
const about = (k: UnitKind) => [el('span', 'cost', String(UNITS[k].cost)), el('div', 'name', UNITS[k].name), el('p', '', UNITS[k].info), stats(k, 1), ...ultLine(k, 1)];
/** Baut nur, wenn die Regeln es zulassen, sonst sagt eine Zeile, warum es nicht geht. */
function place(cell: number, kind: UnitKind, gold: number, quiet = false) {
  const say = (m: string) => { if (!quiet) toast(m, true); }, cost = UNITS[kind].cost;
  if (UNITS[kind].rank === 5 && board.units.some(u => u.owner === ses!.slot && UNITS[u.kind].rank === 5)) return say('Du hast schon einen König. Mehr als einer geht nicht.');
  if (gold < cost) return say(`Dafür fehlen dir ${cost - gold} Gold.`); const no = allowed(cell, kind, gold);
  if (no) return say(no === 'zone' ? `Das ist die Bahn von ${laneOf(cell)}. Baue auf deiner Bahn oder vor der ${home1()}.` : no === 'occupied' && board.map.high[cell] && kind === 'wall' ? 'Auf die Anhöhe kommt kein Gegner, eine Palisade nützt hier nichts. Stell eine Figur hinauf.' : no === 'creep' ? 'Hier läuft gerade ein Gegner durch.' : no === 'path' ? 'Hier würdest du den Weg ganz versperren.' : no === 'bridge' ? shutText() : 'Hier kannst du nicht bauen.');
  send({ k: 'build', cell, kind }); if (touch) tip(null); if (kind !== 'wall') setTimeout(() => speak(cell, kind), 180); if (UNITS[kind].rank === 5) setTool(null);
}
const shutText = () => (board.map.town ? 'So wäre ein Stadttor zu. Lass davor eine Lücke.' : 'So wäre eine Brücke zu. Lass davor eine Lücke.');
/** `tipOf` merkt sich, wozu die Erklärung gehört: `card` verschwindet mit den Bauknöpfen, `held` bleibt nach einem Klick stehen, bis man woanders hinklickt. */
let tipT = 0, tipOf = '';
/** Erklärt etwas beim Darüberfahren und nach einem Klick. Auf dem Handy geht nur der Tipp mit dem Finger. */
function explain(e: HTMLElement, f: () => Node[]) { if (!touch) { e.onmouseenter = () => tip(f(), 0, 'hover'); e.onmouseleave = () => { if (tipOf === 'hover') tip(null); }; } e.addEventListener('click', () => tip(f(), 12, 'held')); }
addEventListener('pointerdown', () => { if (tipOf === 'held') tip(null); }, { capture: true });
function tip(n: Node[] | null, secs = 0, of = '') { clearTimeout(tipT); tipOf = n ? of : ''; show('tip', !!n); $('tip').classList.toggle('held', tipOf === 'held'); if (n) $('tip').replaceChildren(...n); if (n && secs) tipT = window.setTimeout(() => tip(null), secs * 1000); }
let mapAt = 0, landKey = '', topKey = ''; let topWays: number[][] | null = null; const layer = () => { const c = document.createElement('canvas'); c.width = 300; c.height = 220; return c; }, landC = layer(), topC = layer();
/** Kleine Karte in drei Schichten: Land, dann Wege und Leute, zuoberst die Gegner. Neu gemalt wird nur, was sich geändert hat. */
function drawMap(s: Snapshot) {
  if (performance.now() - mapAt < 90) return; mapAt = performance.now(); const m = board.map, { K, ox, oy } = mapScale(), [c0, r0] = m.rect, big = K > 14, at = (row: number, col: number) => [ox + (row - r0 + 0.5) * K, oy + (col - c0 + 0.5) * K], P = (cell: number) => at(rowOf(cell), colOf(cell));
  if (landKey !== String(m.id)) {
    landKey = String(m.id); topKey = ''; const c = landC.getContext('2d')!; c.fillStyle = '#24482a'; c.fillRect(0, 0, 300, 220);
    for (let q = 0; q < W * H; q++) if (!m.base[q]) { const [x, y] = P(q); c.fillStyle = '#3f8a34'; c.fillRect(x - K / 2 - 0.3, y - K / 2 - 0.3, K + 0.6, K + 0.6); if (m.gates.length > 1 && m.zone[q] >= 0) { c.globalAlpha = 0.24; c.fillStyle = COLORS[m.zone[q]]; c.fillRect(x - K / 2, y - K / 2, K, K); c.globalAlpha = 1; } }
    c.fillStyle = 'rgba(255,255,180,.07)'; for (let q = 0; q < W * H; q++) if (!m.base[q] && (colOf(q) + rowOf(q)) & 1) { const [x, y] = P(q); c.fillRect(x - K / 2, y - K / 2, K, K); }
    for (let q = 0; q < W * H; q++) if (m.mud[q]) { const [x, y] = P(q); c.fillStyle = m.keep[q] ? '#2f9fc4' : '#4a4a2a'; c.fillRect(x - K / 2, y - K / 2, K, K); }
  }
  const key = [m.id, s.og, s.bv].join(); if (key !== topKey || topWays !== board.routes) {
    topKey = key; topWays = board.routes; const c = topC.getContext('2d')!; c.drawImage(landC, 0, 0); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#c49458'; c.lineWidth = K * 0.55; board.routes.forEach((way, gi) => { if (!(s.og & (1 << gi))) return; c.beginPath(); way.forEach((q, i) => { const [x, y] = P(q); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); });
    c.fillStyle = m.wild ? '#d9b75c' : '#a89a90'; for (let q = 0; q < W * H; q++) if (m.high[q]) { const [x, y] = P(q); c.fillRect(x - K / 2, y - K / 2, K, K); } { const [x, y] = at(m.well[1], m.well[0]); c.strokeStyle = '#2f9fc4'; c.lineWidth = K * 1.6; c.beginPath(); c.arc(x, y, (K * (m.isle + m.moat)) / 2, 0, 7); c.stroke(); if (m.town) { c.fillStyle = '#d8b088'; c.beginPath(); c.arc(x, y, K * (m.isle - 0.3), 0, 7); c.fill(); } } c.fillStyle = '#b87848'; for (const [a0, b0, a1, b1] of [...m.bridges, ...m.crossings]) { const [x, y] = at(b0 - 0.8, a0 - 0.5); c.fillRect(x, y, (b1 - b0 + 1.6) * K, (a1 - a0 + 1) * K); }
    for (const t of board.units) { const [x, y] = P(t.cell); if (t.kind === 'wall') { c.fillStyle = '#5a3418'; c.fillRect(x - K * 0.45, y - K * 0.45, K * 0.9, K * 0.9); } else { c.fillStyle = '#120a24'; c.fillRect(x - K / 2, y - K / 2, K, K); const q = K * (0.22 + UNITS[t.kind].rank * 0.055); c.fillStyle = COLORS[t.owner & 7]; c.fillRect(x - q, y - q, q * 2, q * 2); } }
    c.fillStyle = '#ff4ad0'; for (const g of m.gates) { const [x, y] = P(g.cell); c.fillRect(Math.max(0, Math.min(293, x + g.side * K * 0.7 - 3)), y - K * 1.1, 7, K * 2.2); } { const [x, y] = at(m.well[1], m.well[0]); c.fillStyle = '#5ff4ff'; if (m.well[1] > rowOf(m.exit)) c.fillRect(Math.min(293, x - K * 0.75), y - K * 1.1, 7, K * 2.2); else { c.beginPath(); c.arc(x, y, K * 0.9, 0, 7); c.fill(); } }
  }
  const c = $<HTMLCanvasElement>('map').getContext('2d')!; c.drawImage(topC, 0, 0);
  for (const o of board.creeps.values()) { const [x, y] = at(o.y, o.x), r = (isBig(o.view.kind) ? 0.45 : 0.23) * K + (big ? 0 : 0.9); c.fillStyle = '#2a0008'; c.beginPath(); c.arc(x, y, r + (big ? 1.8 : 1), 0, 7); c.fill(); c.fillStyle = CREEPS[o.view.kind].fly ? '#ffb0ff' : '#ff3a24'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  { const v = board.frameOn(); const [x, y] = at(v[0], v[1]), [x2, y2] = at(v[2], v[3]); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.strokeRect(x, y, x2 - x, y2 - y); }
}
/** Grösse und Lage der Karte im kleinen Bild. */
function mapScale() { const [c0, r0, c1, r1] = board.map.rect, K = Math.min(300 / (r1 - r0 + 1), 220 / (c1 - c0 + 1)); return { K, ox: (300 - (r1 - r0 + 1) * K) / 2, oy: (220 - (c1 - c0 + 1) * K) / 2 }; }
let keySeats = '';
function drawLobby(s: Snapshot) {
  const land = s.ld ? TOWN : s.p.length; if (land !== laid) { laid = land; clearTimeout(layT); if (laid > 1) layT = window.setTimeout(() => { const n = laid; chores.unshift(() => board.ready(n)); if (!busy) { busy = true; idle(chore); } }, 1500); }      // erst wenn niemand mehr dazukommt, eine grosse Karte braucht Zeit
  section('lobby'); const multi = ses!.kind !== 'solo'; show('codebox', multi); show('seats', multi); text($('roomCode'), ses!.code);
  const sk = JSON.stringify([ses!.slot, s.p.map(p => [p[0], p[6]])]); if (sk !== keySeats) { keySeats = sk; $('seats').replaceChildren(...Array.from({ length: Math.min(MAX_PLAYERS, Math.max(4, s.p.length + 2 - (s.p.length % 2))) }, (_, i) => { const p = s.p[i], li = el('li', p ? '' : 'free', el('i'), p ? p[0] + (i === ses!.slot ? ' (du)' : '') : 'Frei', ...(p ? [el('small', '', RACES[p[6]].name)] : [])); li.style.setProperty('--c', COLORS[i]); return li; })); }
  const mine = s.p[ses!.slot]?.[6] ?? 0, rk = mine + ':' + s.p.map(p => p[6]).join(); if (rk !== keyRace) { if (!keyRace.startsWith(mine + ':')) void attract(mine); keyRace = rk; $('races').replaceChildren(...RACES.map((r, i) => { const b = el('button', i === mine ? 'on' : '', pic(r.units[2], 1, ses!.slot), el('span', '', r.name)) as HTMLButtonElement; b.type = 'button'; b.style.setProperty('--rc', r.color); b.onclick = () => { store.set('volk', String(i)); send({ k: 'race', r: i }); }; return b; })); $('parade').replaceChildren(...[0, 1, 2, 3, 4, 6, 5].map(q => RACES[mine].units[q]).map((k, i) => { const d = el('div', '', pic(k, 1, ses!.slot), el('small', '', UNITS[k].name)); d.style.setProperty('--h', [38, 45, 58, 56, 60, 62, 92][i] + 'px'); explain(d, () => about(k)); return d; })); $('raceInfo').replaceChildren(RACES[mine].info + ' ', el('b', '', RACES[mine].trait)); $('raceTips').replaceChildren(...TIPS[mine as RaceId].map(t => el('li', '', t))); }
  $('maps').hidden = !ses!.host; $('maps').querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === s.ld));
  text($('mapInfo'), s.ld ? 'Sechs Tore, eines je Stadtteil. Ihr verteidigt die Altstadt mit der Stadtkirche. Alle fünf Wellen geht ein weiteres Tor auf.' : multi ? [ 'Allein gibt es ein Tor. Sobald jemand dazukommt, wird die Karte grösser.', 'Jeder hat eine eigene Bahn mit eigenem Tor. Vor der Quelle kommen beide zusammen, dort baut ihr gemeinsam.', 'Jeder hat eine eigene Bahn mit eigenem Tor. In der Mitte steht die Quelle, dort baut ihr gemeinsam.'][Math.min(2, s.p.length - 1)] : '');
  const st = $<HTMLButtonElement>('startBtn'); st.disabled = !ses!.host; text(st, ses!.host ? 'Spiel starten' : `Warte auf ${s.p[0]?.[0] ?? 'den Gastgeber'}`); $('diff').hidden = !ses!.host;
}
const zahl = (n: number) => Math.round(n).toLocaleString('de-CH');
const HEADS: Record<string, string> = { Durchgelassen: 'So viele Gegner kamen aus der eigenen Bahn ins gemeinsame Feld', Leute: 'So viele Figuren hat die Person aufgestellt', Besiegt: 'So viele Gegner haben die eigenen Figuren getötet', Ausgegeben: 'Gold für Figuren, Ausbauten und Palisaden', 'Beste Figur': 'Die Figur mit dem meisten Schaden' };
/** Auswertung am Schluss: Kennzahlen, Auszeichnungen, Tabelle je Person, dazu zwei kleine Diagramme. */
function drawEnd(s: Snapshot) {
  const won = s.ph === 'won', many = s.p.length > 1; setTool(null); board.selected = -1; board.aim(); section('end'); text($('endTitle'), s.mp === TOWN ? (won ? 'Die Altstadt ist sicher' : 'Die Altstadt ist gefallen') : won ? 'Die Quelle ist sicher' : 'Die Quelle ist versiegt'); text($('endText'), (won ? `Alle ${WAVES.length} Wellen geschafft, ${s.lv} Leben übrig.` : `${many ? 'Ihr habt' : 'Du hast'} Welle ${s.w} von ${WAVES.length} erreicht.`) + ` Schwierigkeit: ${DIFFICULTY[s.df].name}.`); $('againBtn').hidden = !ses?.host;
  const st = s.st, sum = s.p.reduce((a, p) => a + p[4], 0), all = sum || 1, box = $('stats'); if (!st) { box.replaceChildren(); return; }
  const dot = (i: number) => { const d = el('i'); d.style.setProperty('--c', COLORS[i]); return d; }, most = (f: (i: number) => number, low = false) => { let b = -1; s.p.forEach((_, i) => { if (b < 0 || (low ? f(i) < f(b) : f(i) > f(b))) b = i; }); return b; }, L = (i: number) => st.p[i], lost = st.lk.reduce((a, b) => a + b, 0), lanes = s.mp > 1;
  const tile = (n: string, v: string) => el('div', 'tile', el('b', '', v), el('span', '', n)), tiles = el('div', 'tiles', tile('Spielzeit', `${Math.floor(st.t / 60)}:${String(st.t % 60).padStart(2, '0')}`), tile('Gegner besiegt', zahl(s.p.reduce((a, p) => a + p[5], 0))), tile('Schaden', zahl(sum)), tile('Gold ausgegeben', zahl(st.p.reduce((a, p) => a + p.spent, 0))), tile('Leben verloren', zahl(lost)));
  // Auszeichnungen
  const prize = (t: string, i: number, what: string, img?: Node) => el('li', '', ...(img ? [img] : [dot(i)]), el('div', '', el('small', '', t), el('b', '', many ? s.p[i][0] : 'Du'), el('span', '', what))), prizes: Node[] = [], hero = most(i => L(i).best?.dmg ?? 0), H1 = L(hero)?.best;
  if (H1) prizes.push(prize('Stärkste Figur', hero, `${RACES[UNITS[H1.kind].race].names[H1.who]}, ${UNITS[H1.kind].name}, Stufe ${H1.level}: ${zahl(H1.dmg)} Schaden`, pic(H1.kind, H1.level, hero)));
  if (many) {
    const d = most(i => s.p[i][4]); if (s.p[d][4]) prizes.push(prize('Am meisten Schaden', d, `${Math.round((s.p[d][4] / all) * 100)} % vom ganzen Schaden`)); if (lanes) { const n = MAPS[s.mp].gates.length, own = s.p.map((_, i) => i).filter(i => i < n), b = own.reduce((a, i) => (L(i).over < L(a).over ? i : a), own[0]); if (own.some(i => L(i).over > L(b).over)) prizes.push(prize('Bollwerk', b, L(b).over ? `${L(b).over} Gegner durchgelassen, am wenigsten` : 'Niemand kam durch')); }
    const g = most(i => L(i).given); if (L(g).given) prizes.push(prize('Am grosszügigsten', g, `${zahl(L(g).given)} Gold verschenkt`)); const w = most(i => L(i).walls); if (L(w).walls) prizes.push(prize('Meiste Palisaden', w, `${L(w).walls} gesetzt`)); const u = most(i => L(i).ults); if (L(u).ults) prizes.push(prize('Meiste Spezialattacken', u, `${L(u).ults} ausgelöst`));
  }
  // Tabelle
  const head = ['', 'Schaden', 'Besiegt', ...(lanes ? ['Durchgelassen'] : []), 'Leute', 'Ausbauten', 'Palisaden', 'Spezialattacken', 'Ausgegeben', ...(many ? ['Verschenkt'] : []), 'Beste Figur'], table = el('table', '', el('thead', '', el('tr', '', ...head.map(h => { const e = el('th', '', h); e.title = HEADS[h] ?? ''; return e; }))), el('tbody', '', ...s.p.map((p, i) => i).sort((a, b) => s.p[b][4] - s.p[a][4]).map(i => {
    const p = s.p[i], l = L(i), share = p[4] / all, bar = el('span', 'part'); bar.style.setProperty('--w', (p[4] / Math.max(1, ...s.p.map(q => q[4]))) * 100 + '%'); const td = (v: string | Node, c = '') => el('td', c, v); return el('tr', i === ses?.slot ? 'me' : '', el('th', '', dot(i), many ? p[0] : 'Du'), el('td', 'dmg', el('span', '', many ? `${zahl(p[4])} (${Math.round(share * 100)} %)` : zahl(p[4])), bar), td(zahl(p[5])), ...(lanes ? [td(i < MAPS[s.mp].gates.length ? String(l.over) : 'keine Bahn')] : []), td(String(l.folk)), td(String(l.ups)), td(String(l.walls)), td(String(l.ults)), td(zahl(l.spent)), ...(many ? [td(zahl(l.given))] : []), td(l.best ? `${UNITS[l.best.kind].name}, ${zahl(l.best.dmg)}` : 'niemand', 'hero'));
  })));
  // Zwei Diagramme mit je einer Reihe: verlorene Leben je Welle, Schaden je Rang
  const topL = Math.max(1, ...st.lk), waves = el('div', 'cols', ...WAVES.map((w, i) => { const v = st.lk[i], c = el('div', v === undefined ? 'none' : ''), b = el('i'); b.style.height = ((v ?? 0) / topL) * 100 + '%'; c.append(el('b', '', v ? String(v) : ''), b, el('small', '', String(i + 1))); c.title = v === undefined ? `Welle ${i + 1}, ${w.title}: nicht erreicht` : `Welle ${i + 1}, ${w.title}: ${v ? v + ' Leben verloren' : 'niemand kam durch'}`; return c; }));
  const only = [...new Set(s.p.map(p => RACES[p[6]].units[3]))], by = RANKS.map((_, r) => st.p.reduce((a, p) => a + p.ranks[r], 0)), order = [5, 4, 3, 2, 1, 0], topR = Math.max(1, ...by), ranks = el('div', 'rows', ...order.map(r => { const b = el('i'); b.style.width = (by[r] / topR) * 100 + '%'; const row = el('div', '', el('span', '', ['Bauern', 'Schützen', 'Ritter', only.length === 1 ? UNITS[only[0]].name : 'Besondere', 'Magier', 'Könige'][r]), el('div', '', b), el('b', '', `${Math.round((by[r] / all) * 100)} %`)); row.title = `${r === 3 ? und(only.map(k => UNITS[k].name)) : RANKS[r]}: ${zahl(by[r])} Schaden`; return row; }));
  box.replaceChildren(tiles, el('ul', 'prizes', ...prizes), el('div', 'scroll', table), el('div', 'charts', el('figure', '', el('figcaption', '', 'Verlorene Leben je Welle'), waves), el('figure', '', el('figcaption', '', 'Wer den Schaden gemacht hat'), ranks)));
}
let toastT = 0, hurtT = 0;
function toast(t: string, bad = false) { const e = $('toast'); e.textContent = t; e.className = 'on' + (bad ? ' bad' : ''); if (bad) speaker.play('nein'); clearTimeout(toastT); toastT = window.setTimeout(() => (e.className = ''), 2200); }

// ---------- Eingaben ----------
const send = (c: Command) => ses?.send(c);
let lastTool: Tool = null, hints = 2;
function setTool(t: Tool) { if (!board) return; if (t && t !== 'ping') lastTool = t; moving = -1; board.tool = t; if (t) board.selected = -1; board.aim(); if (touch) { tip(t && t !== 'ping' ? about(t) : null, 5); if (t === 'wall' && hints-- > 0) toast('Ziehen setzt eine ganze Reihe. Mit zwei Fingern verschiebst du die Karte.'); } if (snap && ses && !$('hud').hidden) { const g = me()?.[1] ?? 0; drawInfo(snap, g); drawCard(snap, g); } if (t === 'ping') toast(`${TIPP} auf die Stelle, die du zeigen willst.`); }
const check = new Sim();
const isMine = (cell: number) => mayBuild(board.map, cell, ses!.slot, i => !!snap?.p[i]?.[3]);
/** Wessen Bahn ist das? */
const laneOf = (cell: number) => snap?.p[board.map.zone[cell]]?.[0] ?? 'jemand anderem';
function allowed(cell: number, kind: UnitKind, gold: number, from = -1) {
  if (!isMine(cell)) return 'zone'; check.map = board.map; check.phase = 'build'; check.blocked = board.blocked.slice(); if (from >= 0) check.blocked[from] = 0;
  check.creeps = [...board.creeps.values()].map(({ view: v }) => ({ kind: v.kind, x: v.x, y: v.y, tx: Math.round(v.x), ty: Math.max(0, Math.round(v.y)) }) as Creep);
  check.units = new Map(board.units.filter(q => q.cell !== from).map(q => [q.cell, asUnit(q)])); return check.canBuild(cell, kind, gold);
}
function onTap(cell: number, paint: boolean) {
  if (!ses || !snap || (snap.ph !== 'build' && snap.ph !== 'wave')) return; const gold = me()?.[1] ?? 0, refresh = () => { board.aim(); drawInfo(snap!, gold); drawCard(snap!, gold); };
  if (cell < 0) { if (!paint) { board.selected = -1; setTool(null); } return; } const t = board.units.find(q => q.cell === cell), tool = board.tool;
  if (tool === 'ping') { send({ k: 'ping', cell }); setTool(null); return; }
  if (moving >= 0) { const from = moving; if (paint) return; if (snap.ph !== 'build') { toast('Umziehen geht nur in der Baupause.', true); setTool(null); return; } if (t && t.kind !== 'wall') { toast('Hier steht schon jemand.', true); return; } const src = board.units.find(q => q.cell === from), no = src && allowed(cell, src.kind, Infinity, from); if (no) { toast(no === 'zone' ? `Das ist die Bahn von ${laneOf(cell)}.` : no === 'path' ? 'Hier würdest du den Weg ganz versperren.' : no === 'bridge' ? shutText() : 'Hier kann niemand stehen.', true); return; } send({ k: 'move', cell: from, to: cell }); setTool(null); setTimeout(() => { board.selected = cell; board.aim(); }, 160); return; }
  if (t && !(t.kind === 'wall' && tool && tool !== 'wall')) { if (paint) return; setTool(null); board.selected = cell; refresh(); if (t.kind !== 'wall') speak(cell, t.kind); if (touch && t.kind !== 'wall' && !store.get('halten')) { store.set('halten', '1'); toast('Halte einen Knopf gedrückt, dann liest du, was er macht.'); } return; }
  if (!tool) { board.selected = -1; refresh(); return; }
  place(cell, tool, gold, paint);
}
/** Lässt eine Figur sprechen. Ohne Ton erscheint, was sie sagt, als Sprechblase. */
let spoke = 0;
function speak(cell: number, k: FolkKind) { const n = performance.now(); if (n - spoke < 500 || !board.units.some(u => u.cell === cell && u.kind === k)) return; spoke = n; if (speaker.say(k, board.side(cell))) return; const l = VOICES[k], [x, y] = board.screen(cell), e = el('span', 'say', l[(Math.random() * l.length) | 0]); e.style.left = x + 'px'; e.style.top = Math.max(130, y - board.tall(cell)) + 'px'; document.querySelectorAll('.say').forEach(q => q.remove()); $('game').append(e); setTimeout(() => e.remove(), 2100); }
function shout(cell: number, k: FolkKind) { if (board.menu) return; speaker.say(k, board.side(cell), true); const [x, y] = board.screen(cell), e = el('span', 'shout', UNITS[k].ult.name + '!'); e.style.left = x + 'px'; e.style.top = Math.max(150, y - board.tall(cell) - 26) + 'px'; e.style.setProperty('--sc', bg(k)); if (UNITS[k].rank === 5) e.classList.add('big'); $('game').append(e); setTimeout(() => e.remove(), 1500); }
let streakT = 0; const streak = (n: number) => { const e = $('streak'); if (n < 10) return; e.textContent = `${n} auf einen Streich!`; e.className = 'on'; clearTimeout(streakT); streakT = window.setTimeout(() => (e.className = ''), 1100); };
DIFFICULTY.forEach((d, i) => { const b = el('button', i === 1 ? 'on' : '', d.name) as HTMLButtonElement; b.type = 'button'; const more = Math.round((d.hp / DIFFICULTY[1].hp - 1) * 100), say = i === 1 ? 'Schwierigkeit' : `Schwierigkeit: Gegner haben ${Math.abs(more)} % ${more > 0 ? 'mehr' : 'weniger'} Leben als auf Normal`; b.title = i === 1 ? '' : say; b.onclick = () => { text($('diffInfo'), say); diff = i as Difficulty; $('diff').querySelectorAll('button').forEach((x, j) => x.classList.toggle('on', j === i)); }; $('diff').append(b); });
const name = $<HTMLInputElement>('name'), code = $<HTMLInputElement>('code'); name.value = store.get('name'); const myName = () => { store.set('name', name.value.trim()); return name.value.trim().slice(0, 12) || 'Ritterin'; };
$('soloBtn').onclick = () => begin(solo(myName()));
async function coop(c: string, create: boolean) {
  if (isServer) { begin(server(myName(), c)); try { history.replaceState(null, '', '?raum=' + c); } catch { /* egal */ } return; }
  if (!roomApi) { $('note').textContent = 'Koop geht in dieser Vorschau nur für angemeldete Leute, mit denen die Seite geteilt ist. Allein kannst du sofort spielen.'; return; }
  $('note').textContent = 'Raum wird geöffnet …'; try { begin(await room(roomApi, myName(), c, create)); $('note').textContent = ''; } catch { $('note').textContent = 'Der Raum liess sich nicht öffnen. Versuche es nochmals.'; }
}
$('hostBtn').onclick = () => coop(newCode(), true);
$('joinForm').onsubmit = e => { e.preventDefault(); const c = code.value.trim().toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) { $('note').textContent = 'Der Code hat vier Buchstaben.'; return; } coop(c, false); };
$('copy').onclick = async () => { const v = isServer ? `${location.origin}/?raum=${ses?.code}` : ses?.code ?? ''; try { await navigator.clipboard.writeText(v); $('copy').textContent = 'Kopiert'; setTimeout(() => ($('copy').textContent = 'Kopieren'), 1500); } catch { toast('Kopieren geht hier nicht. Lies den Code vor.', true); } };
['Lichtung', 'Winterthur'].forEach((name, i) => { const b = el('button', '', name) as HTMLButtonElement; b.type = 'button'; b.onclick = () => send({ k: 'map', m: i }); $('maps').append(b); });
$('startBtn').onclick = () => send({ k: 'start', diff }); $('backBtn').onclick = $('homeBtn').onclick = $('menuBtn').onclick = home; $('againBtn').onclick = () => send({ k: 'again' }); /** Ein Doppelklick zählt einmal: Nach dem ersten Klick bedeutet der Knopf schon etwas anderes. */
let goAt = -1e9;
$('go').onclick = () => {
  const now = performance.now(); if (now - goAt < 600) return; goAt = now; if (snap?.ph === 'build' && !me()?.[2]) pause(false);      // wer die Welle startet, will auch weiterspielen
  send({ k: 'ready', on: me()?.[2] ? 0 : 1 });
};
$('auto').onclick = () => {
  if (performance.now() - goAt < 600) return; const on = me()?.[8] ? 0 : 1, many = (snap?.p.filter(p => p[3]).length ?? 1) > 1;      // ein Doppelklick auf «Welle starten» trifft den Schalter nicht
  toast(!on ? 'Auto-Start aus: Nach jeder Welle kommt eine Pause.' : many ? 'Auto-Start an: Nach jeder Welle bist du automatisch bereit.' : 'Auto-Start an: Nach dieser Welle geht es ohne Pause weiter.'); send({ k: 'auto', on });
};
$('gift').onsubmit = e => { e.preventDefault(); const n = Math.floor(+giftSum().value), p = snap?.p[giftTo]; if (!p) return giftClose(); if (!(n > 0) || n > (me()?.[1] ?? 0)) return toast(`Du hast ${me()?.[1] ?? 0} Gold.`, true); send({ k: 'gift', to: giftTo, n }); toast(`${n} Gold an ${p[0]} geschenkt`); giftClose(); }; $('giftEnd').onclick = giftClose;
const view = () => board.focus(board.wide ? (ses!.slot < board.map.gates.length ? ses!.slot : 0) : -1); $('viewBtn').onclick = view;
{ const cv = $<HTMLCanvasElement>('map'); let on = false; const go = (e: PointerEvent) => { if (!board) return; const b = cv.getBoundingClientRect(), { K, ox, oy } = mapScale(), { rect: [c0, r0, c1, r1] } = board.map; board.look((((e.clientX - b.left) / b.width) * 300 - ox) / K - (r1 - r0 + 1) / 2, (((e.clientY - b.top) / b.height) * 220 - oy) / K - (c1 - c0 + 1) / 2); }; cv.addEventListener('pointerdown', e => { on = true; cv.setPointerCapture(e.pointerId); go(e); }); cv.addEventListener('pointermove', e => { if (on) go(e); }); cv.addEventListener('pointerup', () => (on = false)); }
$('more').onclick = () => document.body.classList.toggle('mehr'); addEventListener('pointerdown', e => { if (!(e.target as HTMLElement).closest?.('#more,#tools')) document.body.classList.remove('mehr'); }, { capture: true }); $('tools').addEventListener('click', () => document.body.classList.remove('mehr'));
/** Der Bildschirm bleibt an, solange gespielt wird. */
let awake: { release(): Promise<void> } | null = null; async function wake(on: boolean) { try { if (on && !awake) { awake = await (navigator as unknown as { wakeLock: { request(t: string): Promise<typeof awake> } }).wakeLock.request('screen'); } else if (!on && awake) { await awake.release(); awake = null; } } catch { awake = null; } }
document.addEventListener('visibilitychange', () => { awake = null; if (document.hidden) { if (touch) pause(true); } else if (!$('hud').hidden) void wake(true); });
/** Allein lässt sich das Spiel anhalten. Bauen geht auch in der Pause. */
function pause(on: boolean) { if (ses?.kind !== 'solo' || testing || !$('feed').hidden) return; ses.speed = on ? 0 : 1; $('pause').classList.toggle('on', on); show('pauseSign', on); }
/** Das Tempo gilt für alle im Raum. Wer es umstellen darf, steht in HOST_ONLY. */
const mySpeed = () => !!ses && (ses.host || !HOST_ONLY.has('speed'));
function faster() { if (!snap) return; if (!mySpeed()) return toast('Das Tempo bestimmt, wer den Raum eröffnet hat.', true); pause(false); send({ k: 'speed', n: SPEEDS[(SPEEDS.indexOf(snap.sp) + 1) % SPEEDS.length] }); }
$('speed').onclick = faster; $('coachBtn').onclick = () => coachSet(!coachOn); $('ratGo').onclick = coachDo; $('ratPic').onclick = coachShow;
explain($('goldBox'), () => [el('div', 'name', 'Dein Gold'), el('p', '', `Du bekommst es für besiegte Gegner und nach jeder Welle.${(snap?.p.length ?? 1) > 1 ? ' Für besiegte Gegner bekommen alle gleich viel.' : ''} Damit stellst du Figuren auf und baust sie aus.`)]);
explain($('lifeBox'), () => [el('div', 'name', `Leben der ${home1()}`), el('p', '', `Jeder Gegner, der durchkommt, kostet mindestens eines, starke Gegner mehr. Bei 0 ist die Partie verloren.`)]);
$('pause').onclick = $('pauseSign').onclick = () => pause(!!ses?.speed);
addEventListener('keyup', e => { if (e.key === ' ' && !$('hud').hidden && (e.target as HTMLElement).tagName === 'BUTTON') e.preventDefault(); });      // sonst drückt Firefox den zuletzt benutzten Knopf ein zweites Mal
addEventListener('keydown', e => { if (e.key === 'Escape') { feedOpen(false); giftClose(); } if ($('hud').hidden || e.ctrlKey || e.metaKey || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return; const k = /^(Digit|Numpad)\d$/.test(e.code) ? e.code.at(-1)! : e.key.toUpperCase(); if (k === 'ESCAPE') { show('gfx', false); board.selected = -1; setTool(null); return; } if (e.key === ' ') { e.preventDefault(); if (!$('go').hidden && !e.repeat) $('go').click(); return; } if (e.repeat) return; if (k === 'C') return view(); if (k === 'T') return faster(); if (k === 'H') return coachSet(!coachOn); if (k === 'R') return coachDo(); if (k === 'P') return pause(!!ses?.speed); if (k === 'N') { if (!$('auto').hidden) $('auto').click(); return; } if (k === 'Q') return setTool(board.tool === 'wall' ? null : 'wall'); for (const b of $('card').querySelectorAll('button')) if (b.querySelector('kbd')?.textContent === k) { b.click(); return; } });

// ---------- Klang ----------
const speaker = new Speaker(); try { Object.assign(speaker.vol, JSON.parse(store.get('ton') || '{}')); } catch { /* Vorgaben gelten */ }
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => speaker.start(), { capture: true });      // iPhones geben den Ton erst beim Loslassen frei
document.addEventListener('click', e => { if ((e.target as HTMLElement).closest?.('button')) speaker.play('klick'); });
function drawTon() { $<HTMLInputElement>('volMusic').value = String(speaker.vol.music * 100); $<HTMLInputElement>('volSfx').value = String(speaker.vol.sfx * 100); $<HTMLInputElement>('volVoice').value = String(speaker.vol.voice * 100); for (const id of ['mute', 'muteMenu']) { $(id).classList.toggle('off', speaker.vol.mute); $(id).title = speaker.vol.mute ? 'Ton einschalten' : 'Ton ausschalten'; } }
const setTon = (v: Partial<typeof speaker.vol>) => { Object.assign(speaker.vol, v); speaker.apply(); store.set('ton', JSON.stringify(speaker.vol)); drawTon(); };
for (const id of ['mute', 'muteMenu']) $(id).onclick = () => setTon({ mute: !speaker.vol.mute }); $('volMusic').oninput = e => setTon({ music: +(e.target as HTMLInputElement).value / 100, mute: false }); $('volVoice').oninput = e => setTon({ voice: +(e.target as HTMLInputElement).value / 100, mute: false }); $('volSfx').oninput = e => setTon({ sfx: +(e.target as HTMLInputElement).value / 100, mute: false }); drawTon();
let tonPhase = '';
/** Gibt der Musik weiter, was im Spiel los ist. */
function tune(s: Snapshot) {
  const a = speaker.s; if (!a) return; const big = s.ph === 'wave' || s.ph === 'build' ? WAVES[s.w - 1].groups.some(g => isBig(g.kind)) : false;
  a.mood = { phase: s.ph === 'lobby' ? 'menu' : s.ph, left: s.ph === 'build' ? (s.p.filter(p => p[3]).every(p => p[2]) ? 0 : s.tm) : 0, wave: s.w, boss: big, crowd: Math.min(1, s.cr.length / 9 / 26), race: me()?.[6] ?? 1 };
  if (tonPhase !== s.ph) { if (s.ph === 'wave') a.turn('wave'); if (s.ph === 'build' && tonPhase === 'wave') a.turn('calm'); if (s.ph === 'won' || s.ph === 'lost') a.turn(s.ph); tonPhase = s.ph; }
}

// ---------- Feedback ----------
let feedKind: Kind = 'wunsch', paused: 0 | 1 = 0; const HINT = { wunsch: 'Was fehlt dir? Zum Beispiel ein neuer Gegner, eine andere Karte, ein Volk.', reklamation: 'Was stört oder geht nicht? Schreib, was du gerade gemacht hast.' };
/** Allein steht das Spiel still, solange jemand schreibt. */
function feedOpen(on: boolean) {
  if (on === !$('feed').hidden) return; show('feed', on); show('gfx', false); if (ses?.kind === 'solo') { if (on) { paused = ses.speed; ses.speed = 0; } else if (paused) { ses.speed = paused; paused = 0; } }
  if (on) { text($('feedNote'), ''); $<HTMLTextAreaElement>('feedText').placeholder = HINT[feedKind]; $('feedText').focus(); void feedList(); }
}
async function feedList() {
  const b = await mailbox(isServer).catch(() => null), l = b ? await b.list().catch(() => []) : []; const day = (t: number) => new Date(t).toLocaleDateString('de-CH', { day: 'numeric', month: 'long' });
  $('feedList').replaceChildren(...l.map(e => el('li', '', el('b', e.status.split(' ')[0], e.status[0].toUpperCase() + e.status.slice(1)), e.text, el('small', '', `${e.typ === 'wunsch' ? 'Wunsch' : 'Reklamation'} von ${e.name || 'jemandem'}, ${day(e.at)}`), ...(e.antwort ? [el('small', '', 'Antwort: ' + e.antwort)] : []))));
}
$('feedKind').querySelectorAll('button').forEach(b => (b.onclick = () => { feedKind = b.dataset.k as Kind; $('feedKind').querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b)); $<HTMLTextAreaElement>('feedText').placeholder = HINT[feedKind]; }));
$('feedBtn').onclick = $('feedMenu').onclick = () => feedOpen(!!$('feed').hidden); $('feedClose').onclick = () => feedOpen(false);
$('feed').onsubmit = async e => {
  e.preventDefault(); const t = $<HTMLTextAreaElement>('feedText'), v = t.value.trim(), n = $('feedNote'), go = $<HTMLButtonElement>('feedSend'), say = (m: string, bad = false) => { n.textContent = m; n.classList.toggle('bad', bad); }; if (v.length < 5) return say('Schreib noch ein paar Worte mehr.', true);
  go.disabled = true; say('Wird geschickt …'); const p = me();
  try {
    const b = await mailbox(isServer); if (!b) { await navigator.clipboard.writeText(v).catch(() => {}); say('Hier gibt es keinen Briefkasten. Der Text liegt in deiner Zwischenablage.', true); return; }
    await b.send(feedKind, v, p?.[0] ?? (store.get('name') || 'Gast'), { fassung: __BUILD__, volk: p ? RACES[p[6]].name : '', welle: snap?.w ?? 0, spieler: snap?.p.length ?? 0, schwierigkeit: snap ? DIFFICULTY[snap.df].name : '', fps: Math.round(gov.fps), grafik: LEVELS[gov.level].name, fenster: `${innerWidth}×${innerHeight}`, browser: navigator.userAgent.slice(0, 160) });
    t.value = ''; say('Danke, ist angekommen!'); void feedList();
  } catch (x) { say((x as Error).message, true); } finally { go.disabled = false; }
};
$('feedText').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') feedOpen(false); });

// ---------- Bildrate und Grafikstufe ----------
const saved = store.get('grafik'), gov = new Governor(store.get('leistung'), /^[0-4]$/.test(saved) ? +saved : undefined); gov.auto = !/^[0-4]$/.test(saved);      // «grafik»: von Hand gewählt. «leistung»: was dieses Gerät erwiesenermassen schafft
gov.onKeep = m => store.set('leistung', m);
gov.onChange = (l, why) => {
  drawGfx(); if (why !== 'hand' && why !== 'start') { if (!board.menu && why === 'down') toast(`Grafik auf «${LEVELS[l].name}» gestellt, damit es flüssig läuft.`); gov.busy = true; void board.raise(LEVELS[l], () => gov.level === l).finally(() => { if (gov.level === l) gov.busy = false; }); return; }
  gov.busy = false; board.quality(LEVELS[l]);
};
function graph(cv: HTMLCanvasElement, big: boolean) {
  const c = cv.getContext('2d')!, w = cv.width, h = cv.height, v = gov.hist, n = big ? 60 : 20, top = Math.max(70, ...v), y = (f: number) => h - 3 - (Math.min(f, top) / top) * (h - 8); c.clearRect(0, 0, w, h);
  if (big) { c.font = '800 20px "Alegreya Sans"'; for (const f of [30, 60]) { c.strokeStyle = 'rgba(190,205,255,.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(34, y(f)); c.lineTo(w, y(f)); c.stroke(); c.fillStyle = '#b9c3e6'; c.fillText(String(f), 6, y(f) + 7); } }
  const l = v.slice(-n); if (l.length < 2) return; const x0 = big ? 40 : 1; c.lineWidth = big ? 5 : 3.5; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = gov.fps >= 48 ? '#8fe85a' : gov.fps >= 28 ? '#ffd24a' : '#ff6a4a'; c.beginPath(); l.forEach((f, i) => { const x = x0 + ((w - x0 - 4) * (n - l.length + i)) / (n - 1); i ? c.lineTo(x, y(f)) : c.moveTo(x, y(f)); }); c.stroke();
}
function drawGfx() {
  const f = Math.round(gov.fps), b = $('fps'); text($('fpsNo'), String(f)); b.className = f >= 48 ? '' : f >= 28 ? 'mid' : 'low'; graph($<HTMLCanvasElement>('fpsLine'), false); if ($('gfx').hidden) return;
  text($('gfxNote'), `${f} Bilder pro Sekunde, das langsamste brauchte ${Math.round(gov.worst)} ms. ${gov.auto ? `Die Automatik hat «${LEVELS[gov.level].name}» gewählt.` : `Fest auf «${LEVELS[gov.level].name}».`}`); graph($<HTMLCanvasElement>('gfxLine'), true);
  $('gfxSet').querySelectorAll('button').forEach((q, i) => q.classList.toggle('on', i ? !gov.auto && gov.level === LEVELS.length - i : gov.auto));
}
$('gfxSet').append(...['Automatisch', ...LEVELS.map(l => l.name).reverse()].map((t, i) => { const b = el('button', '', t) as HTMLButtonElement; b.onclick = () => { gov.choose(i ? LEVELS.length - i : -1); store.set('grafik', i ? String(LEVELS.length - i) : ''); drawGfx(); }; return b; }));
for (const id of ['full', 'fullMenu']) { show(id, document.fullscreenEnabled); $(id).onclick = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('Dein Browser erlaubt hier kein Vollbild.', true)); }
$('fps').onclick = () => { show('gfx', !!$('gfx').hidden); drawGfx(); }; $('gfxMenu').onclick = () => { show('gfx', !!$('gfx').hidden); drawGfx(); }; setInterval(() => board && (!$('hud').hidden || !$('gfx').hidden) && drawGfx(), 1000);

// ---------- Leistungstest ----------
const fein = /^([0-3]):([1-3])$/.exec(store.get('fein')); let wasMenu = false, testPause: 0 | 1 = 0;
const mio = (n: number) => (n / 1e6).toLocaleString('de-CH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const testRows = (r: Reading[]) => $('benchRows').replaceChildren(...r.map(x => { const t = el('tr'); t.classList.toggle('bad', x.fps < Math.min(55, r[0].fps * 0.9)); t.append(...[String(x.count), x.count ? FINE_NAMES[x.fine] : 'nur Karte', mio(x.tris) + ' Mio.', String(Math.round(x.fps)), x.gpu === null ? 'unbekannt' : x.gpu.toLocaleString('de-CH') + ' ms'].map(v => el('td', '', v))); return t; }));
function testOpen() { if (ses && ses.kind !== 'solo' && !board.menu) return toast('Im Koop läuft das Spiel weiter. Starte den Test im Hauptmenü.'); show('gfx', false); feedOpen(false); show('bench', true); testRows([]); ($('benchBar').firstElementChild as HTMLElement).style.width = '0'; text($('benchText'), 'Der Test füllt rund 25 Sekunden lang das Bild mit immer feineren Figuren und stellt danach die beste Feinheit ein. Lass das Fenster offen und gross.'); text($('benchNote'), 'Das Ergebnis geht mit dem Namen deiner Grafikkarte und der Fenstergrösse an die Entwickler.'); show('benchGo', true); text($('benchEnd'), 'Schliessen'); }
function testClose() { if (testing) { halt = true; return; } show('bench', false); }
async function testRun() {
  if (testing) return; testing = true; halt = false; show('benchGo', false); text($('benchEnd'), 'Abbrechen'); wasMenu = board.menu; if (ses?.kind === 'solo') { testPause = ses.speed; ses.speed = 0; } document.body.classList.add('testing'); if (wasMenu) { board.menu = false; board.focus(-1, true); }
  let v: Verdict | null = null; const gl = board.renderer.getContext() as WebGL2RenderingContext;
  try { v = await bench({ gl, stage: s => board.stage(s.count, s.fine), frame: () => board.frame(), tris: () => board.tris }, (i, s, r) => { testRows(r); ($('benchBar').firstElementChild as HTMLElement).style.width = (i / STAGES.length) * 100 + '%'; text($('benchText'), i < STAGES.length ? (s.count ? `${s.count} Figuren, ${FINE_NAMES[s.fine]}` : 'Nur die Karte') : ''); }, () => halt); } catch (e) { console.error(e); }
  await board.stage(-1, 0); document.body.classList.remove('testing'); if (wasMenu && $('hud').hidden) board.menu = true;      // hat das Spiel inzwischen begonnen, bleibt es im Spiel
  if (ses?.kind === 'solo' && testPause) ses.speed = testPause; testPause = 0; testing = false; text($('benchEnd'), 'Schliessen'); show('benchGo', true); text($('benchGo'), 'Nochmals testen');
  if (!v) { text($('benchText'), halt ? 'Abgebrochen. Die Einstellung bleibt, wie sie war.' : 'Der Test brach ab, weil das Fenster nicht sichtbar war. Starte ihn nochmals.'); if (halt || !$('hud').hidden) show('bench', false); return; }
  board.finest = v.finest; board.gain = v.gain; store.set('fein', `${v.finest}:${v.gain}`); text($('benchText'), `${v.end === 'eingebrochen' ? `Dein Computer schafft ${mio(v.most)} Millionen Dreiecke pro Bild mit ${v.fps} FPS.` : `Dein Computer hielt jede Belastung aus, bis ${mio(v.most)} Millionen Dreiecke pro Bild.`} ${v.finest ? `Die Figuren sind ab jetzt bis zu «${FINE_NAMES[v.finest]}», je näher du heranzoomst, desto feiner.` : 'Damit es flüssig läuft, bleiben die Figuren grob.'}`);
  const b = await mailbox(isServer).catch(() => null); try { if (!b?.note) throw 0; await b.note({ karte: card(gl), fenster: `${innerWidth}×${innerHeight}`, dichte: devicePixelRatio, stufe: LEVELS[gov.level].name, fassung: __BUILD__, feinheit: v.finest, naehe: v.gain, werte: v.readings.map(x => `${x.count}×${x.fine}: ${mio(x.tris)} Mio, ${x.fps} FPS (tief ${x.low}), ${x.gpu ?? '?'} ms`).join(' | ') }); text($('benchNote'), 'Danke, das Ergebnis ist angekommen.'); } catch { text($('benchNote'), 'Das Ergebnis blieb auf deinem Computer.'); }
}
$('testBtn').onclick = testOpen; $('benchGo').onclick = () => void testRun(); $('benchEnd').onclick = testClose;

addEventListener('resize', layout); layout(); coachSet(coachOn);
requestAnimationFrame(() => setTimeout(() => {
  try { board = new Board($('game')); layout(); } catch (e) { console.error(e); $('load').querySelector('span')!.textContent = 'Dein Browser zeigt hier kein WebGL. Öffne das Spiel in einem aktuellen Chrome, Firefox oder Safari.'; return; }
  document.documentElement.style.setProperty('--stone', `url(${stoneUrl()})`); board.onTap = onTap; board.onCancel = () => { if (board.selected >= 0) { board.selected = -1; setTool(lastTool); } else setTool(null); }; board.onShout = shout; board.onStreak = streak; board.onSound = (n, l, x, v) => speaker.play(n, l, x, v); board.onLeak = () => { if (board.menu) return; $('hurt').className = 'on'; clearTimeout(hurtT); hurtT = window.setTimeout(() => ($('hurt').className = ''), 90); }; board.quality(LEVELS[gov.level]); if (fein) { board.finest = +fein[1]; board.gain = +fein[2]; } void attract();
  const c = new URLSearchParams(location.search).get('raum'); if (isServer && c && /^[A-Za-z]{4}$/.test(c)) code.value = c.toUpperCase();
  let before = 0; const loop = (t: number) => { if (!(window as { irrwallHold?: boolean }).irrwallHold) { if (!testing) board.frame(); if (before && !document.hidden && !testing) { gov.play = !board.menu && snap?.ph === 'wave'; gov.push(t - before); }; } before = t; requestAnimationFrame(loop); }; Object.assign(window, { irrwall: { board, encode, gov, speaker, get ses() { return ses; }, get snap() { return snap; }, setTool, H } });
  // Das Ladebild geht erst weg, wenn die Grafikkarte bereit ist und die ersten Bilder gezeichnet sind. Vorratsporträts kommen danach.
  void board.warm().catch(console.error).finally(() => { requestAnimationFrame(loop); let n = 4;      // auf tiefer Stufe entsteht der Schatten erst im dritten Bild
    const open = () => { if (n--) return void requestAnimationFrame(open); $('load').className = 'off'; for (const k of CREEP_KINDS) void iconSoon(k, 1, 0, false); for (let w = 1; w <= WAVES.length; w++) void foes(w); }; open(); });
}, 30));
(async () => { const api = await (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude?.use('room').catch(() => null); if (api) roomApi = api as RoomApi; })();
