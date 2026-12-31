// Die Tipps in Worten. Was sinnvoll ist, rechnet `shared/coach.ts` aus, hier stehen nur die Sätze dazu.
// Zahlen, Namen und Wirkungen kommen aus `config.ts`. Je Einheit steht hier nur der Artikel.
import { Sim, asUnit, decodeCreeps, decodeUnits, decodeWalls, flow, unitRange } from '../shared/sim.ts';
import { CREEPS, HARVEST, HIGH, RISE, UNITS, UP_DMG } from '../shared/config.ts';
import { MAPS } from '../shared/maps.ts';
import type { Creep, Snapshot } from '../shared/sim.ts';
import type { Advice } from '../shared/coach.ts';
import type { CreepKind, FolkKind, UnitKind } from '../shared/config.ts';

/** Stellt aus einem Spielstand die Partie so weit nach, wie der Trainer sie braucht. Darum geht er allein und im Koop gleich. */
export function mirror(s: Snapshot): Sim {
  const m = MAPS[s.mp], q = new Sim(), blocked = m.base.slice(), units = [...decodeWalls(s.wl), ...decodeUnits(s.un, s.en)]; for (const u of units) if (!m.high[u.cell]) blocked[u.cell] = 1;
  s.p.forEach(([name, gold, ready, online, , , race], i) => { q.join(name + i); Object.assign(q.players[i], { gold, ready: !!ready, online: !!online, race }); });
  return Object.assign(q, {
    map: m, phase: s.ph, wave: s.w, timer: s.tm, diff: s.df, lives: s.lv, blocked, dist: flow(blocked, [m.exit]), buildVersion: s.bv + 1e6, open: m.gates.map((_, i) => i).filter(i => s.og & (1 << i)),
    units: new Map(units.map(u => [u.cell, asUnit(u)])),
    creeps: decodeCreeps(s.cr).map(c => ({ kind: c.kind, x: c.x, y: c.y, tx: Math.round(c.x), ty: Math.max(0, Math.round(c.y)) }) as Creep),
  });
}

export const PLURAL: Record<CreepKind, string> = { kobold: 'Kobolde', imp: 'Wichtel', wolf: 'Wölfe', troll: 'Trolle', harpy: 'Harpyien', ogre: 'Oger', king: 'Moorkönige' };
const percent = (n: number) => `${Math.round(n * 100)}\u00a0%`, dec = (n: number) => String(n).replace('.', ',');
/** Wort und Artikel, damit die Sätze klingen, als sässe jemand daneben. Eine neue Einheit ohne Artikel meldet `npm run check`. */
const ART: Record<FolkKind, 'der' | 'die' | 'das'> = {
  coal: 'der', cannon: 'die', hammer: 'der', pipe: 'das', ember: 'die', kingF: 'der', forge: 'die', gard: 'die', star: 'die', root: 'der', pump: 'die', stag: 'die', kingD: 'der', inn: 'das',
  fish: 'der', spear: 'die', bear: 'der', mammoth: 'der', aurora: 'die', kingI: 'der', lamp: 'die', grave: 'der', soul: 'die', bone: 'der', crypt: 'das', void: 'die', kingS: 'der', altar: 'der',
};
const art = (k: UnitKind) => (k === 'wall' ? 'die' : ART[k]), he = (k: UnitKind) => ({ der: 'er', die: 'sie', das: 'es' })[art(k)], den = (k: UnitKind) => (art(k) === 'der' ? 'den' : art(k)), dat = (k: UnitKind) => (art(k) === 'die' ? 'ihr' : 'ihm'), einen = (k: UnitKind) => ({ der: 'einen', die: 'eine', das: 'ein' })[art(k)];
const NTH = ['', '', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte', 'achte'], TIMES = ['', 'einem', 'zwei', 'drei', 'vier', 'fünf'], FOLD = ['', '', 'doppelt', 'dreimal', 'viermal'];

/** Was zu tun ist, in einer Zeile. */
export function headline(a: Advice, gold: number): string {
  const name = UNITS[a.kind].name, poor = a.cost > gold; if (a.act === 'ready') return 'Starte die Welle';
  if (a.act === 'row') return `Setz Palisaden bei ${art(a.kind) === 'die' ? 'deiner' : 'deinem'} ${name}`;
  if (a.act === 'up') return poor ? `Spar auf Stufe ${a.level} für ${den(a.kind)} ${name}` : `Bau ${den(a.kind)} ${name} auf Stufe ${a.level} aus`;
  return poor ? `Spar auf ${einen(a.kind)} ${name}` : `Stell ${einen(a.kind)} ${name} auf`;
}
/** Was auf dem Knopf steht. */
export const button = (a: Advice) => (a.act === 'ready' ? 'Starten' : a.act === 'row' ? 'Palisaden wählen' : `${{ build: 'Aufstellen', up: 'Ausbauen' }[a.act]} für ${a.cost} Gold`);
/** Was ein Haus bewirkt, mit den Zahlen aus den Regeln. */
export function benefit(k: UnitKind): string {
  const h = UNITS[k].help ?? {}, l: string[] = [];
  if (h.melt) l.push(`Gegner, die daneben brennen, verlieren ${percent(h.melt[0])} ihrer Rüstung`);
  if (h.grow) l.push(`Wer daneben steht, wächst ${FOLD[h.grow[0]]} so schnell und wird bis zu ${percent(h.full![0])} stärker`);
  if (h.reach) l.push(`Wer daneben steht, trifft ${dec(h.reach[0])} Felder weiter${h.frost ? ` und friert Gegner schon nach ${TIMES[h.frost[0]]} Treffern ein` : ''}`);
  if (h.bones) l.push(`Skelette, die daneben aufstehen, schlagen ${RISE.dead + h.bones[0]}-mal statt ${RISE.dead}-mal zu`);
  if (h.charge) l.push(`Spezialattacken laden hier ${percent(h.charge[0])} schneller`);
  return l.join('. ') + '.';
}
/** So viel mehr Schaden macht die neue Stufe, in Worten, wo es geht. */
const stronger = (level: number) => { const x = +(UP_DMG[level - 1] / UP_DMG[level - 2]).toFixed(1); return x === 2 ? 'doppelt so viel' : x > 2 && x < 2.5 ? 'mehr als doppelt so viel' : x >= 1.7 && x < 2 ? 'fast doppelt so viel' : `${dec(x)}-mal so viel`; };
/** Wen ein Angriff ausser dem Vordersten noch trifft. */
const sweep = (k: UnitKind) => { const d = UNITS[k], x = `${art(k)} ${d.name}`, X = x[0].toUpperCase() + x.slice(1); return d.line ? `${X} trifft alle, die in einer Reihe laufen.` : d.chain ? 'Jeder Treffer springt gleich zum Nächsten weiter.' : d.nova ? `${X} trifft alle rundherum.` : d.cone ? `${X} trifft alle, die vor ${dat(k)} laufen.` : `${X} trifft auch alle, die daneben laufen.`; };

/** Was an einem Gegner auffällt, verglichen mit dem gewöhnlichen Kobold. */
const trait = (k: CreepKind) => { const c = CREEPS[k], o = CREEPS.kobold; return c.armor ? 'gepanzerte ' : c.speed >= o.speed * 1.4 ? 'schnelle ' : c.hp >= o.hp * 5 ? 'zähe ' : ''; };

/** Wie es gerade steht: laufende oder nächste Welle, ob schon gekämpft wird und ob jemand allein spielt. */
export interface Scene { wave: number; fight: boolean; alone: boolean }
/** Wieso das jetzt hilft. Jeder Rat nennt nur den wichtigsten Grund, sonst liest sich einer wie der andere. */
export function because(a: Advice, at: Scene): string {
  const w = a.why, d = UNITS[a.kind], it = he(a.kind), It = it[0].toUpperCase() + it.slice(1), n = w.answer;
  if (a.act === 'ready') return 'Dein Gold ist ausgegeben.' + (w.bonus ? (at.alone ? ` Wenn du jetzt startest, bekommst du ${w.bonus} Gold extra.` : ` Wenn alle jetzt starten, bekommt jeder ${w.bonus} Gold extra.`) : '');
  if (a.act === 'row') return `${It} hat ${w.reach > 6 ? w.reach : w.reach > 1 ? `nur ${w.reach}` : 'noch keine'} Felder Weg in Reichweite. Zieh dort eine Reihe quer über die Bahn und lass am Rand ein Feld offen, dann laufen die Gegner länger an ${dat(a.kind)} vorbei.`;
  if (w.reason === 'harvest') { let k = 0, sum = 0; while (sum < d.cost) sum += Math.min(HARVEST.max, w.bonus + HARVEST.more * k++); return `${It} bringt dir nach der ersten Welle ${w.bonus} Gold und dann jedes Mal ${HARVEST.more} mehr. Nach ${k} Wellen hast du den Preis wieder drin.`; }
  if (w.reason === 'help') return `${a.act === 'up' ? d.ups[a.level - 2] : benefit(a.kind)} ${w.neighbours > 1 ? `Das hilft ${w.neighbours} Leuten in der Nähe.` : 'Das hilft jemandem gleich daneben.'}`;
  if (!w.foe) return d.info;
  const many = w.heads > 1, foe = `${w.wave > at.wave ? `In Welle ${w.wave}` : at.fight ? 'Gerade' : 'Gleich'} ${many ? `kommen ${w.heads} ${w.reason === 'armor' || w.reason === 'air' ? '' : trait(w.foe)}${PLURAL[w.foe]}` : `kommt ${w.foe === 'king' ? 'der' : 'ein'} ${CREEPS[w.foe].name}`}`;
  if (a.act === 'up') return `${foe}. Auf Stufe ${a.level} ${unitRange(a.kind, a.level) > unitRange(a.kind, a.level - 1) ? `reicht ${it} weiter und macht` : `macht ${it}`} ${stronger(a.level)} Schaden${d.ult.from === a.level ? ` und lernt «${d.ult.name}».` : a.level === 3 && !Object.entries(PLURAL).some(([c, p]) => c !== w.foe && d.ups[a.level - 2].includes(p)) ? `. ${d.ups[a.level - 2]}` : '.'}`;
  if (w.reason === 'air') return `${foe}. ${n === 0 ? 'Die fliegen über alles hinweg, und bis jetzt trifft sie dort oben niemand.' : n === 1 ? 'Bis jetzt kommt nur eine Figur an sie heran.' : NTH[n + 1] ? `An sie heran kommen erst ${n} Figuren, ${art(a.kind)} ${d.name} wäre ${art(a.kind)} ${NTH[n + 1]}.` : `${It} trifft auch in die Luft.`}`;
  if (w.reason === 'armor') return `${foe}, und die tragen Rüstung. ${art(a.kind) === 'die' ? 'Bei der' : 'Beim'} ${d.name} zählt die ${d.pierce >= 1 ? 'gar nicht' : d.pierce === 0.5 ? 'nur halb' : `nur zu ${percent(1 - d.pierce)}`}.`;
  if (w.reason === 'boss') return `${foe}. ${many ? 'Jeder davon' : 'Der'} hält so viel aus wie ${Math.round(CREEPS[w.foe].hp / CREEPS.kobold.hp)} Kobolde.`;
  if (w.reason === 'swarm') return `${foe}. ${sweep(a.kind)}`;
  return `${foe}. ${n === 0 ? 'Noch hält sie niemand auf.' : w.short ? 'Dafür sind deine Leute noch zu schwach.' : ''} ${w.spot === 'high' ? `Auf der Anhöhe trifft ${it} weiter und macht ${percent(HIGH.dmg)} mehr Schaden.` : w.spot === 'wall' ? `Auf der Palisade verändert ${it} den Weg nicht.` : `Vom markierten Feld aus deckt ${it} ${w.reach} Felder Weg ab.`}`.replace('  ', ' ');
}
