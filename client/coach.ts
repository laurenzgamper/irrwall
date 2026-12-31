// Der Trainer in Worten. Was sinnvoll ist, rechnet `shared/coach.ts` aus, hier stehen nur die Sätze dazu.
// Zahlen, Namen und Wirkungen kommen aus `config.ts`. Kein Satz hängt an einem bestimmten Volk.
import { Sim, NO_AURA, decodeCreeps, decodeUnits, decodeWalls, flow } from '../shared/sim.ts';
import { CREEPS, KING_AURA, UNITS, UP_AURA, UP_DMG } from '../shared/config.ts';
import { MAPS } from '../shared/maps.ts';
import type { Creep, Snapshot } from '../shared/sim.ts';
import type { Advice } from '../shared/coach.ts';
import type { CreepKind } from '../shared/config.ts';

/** Stellt aus einem Spielstand die Partie so weit nach, wie der Trainer sie braucht. Darum geht er allein und im Koop gleich. */
export function mirror(s: Snapshot): Sim {
  const m = MAPS[s.mp], q = new Sim(), blocked = m.base.slice(), units = [...decodeWalls(s.wl), ...decodeUnits(s.un, s.en)]; for (const u of units) if (!m.high[u.cell]) blocked[u.cell] = 1;
  s.p.forEach(([name, gold, ready, online, , , race], i) => { q.join(name + i); Object.assign(q.players[i], { gold, ready: !!ready, online: !!online, race }); });
  return Object.assign(q, {
    map: m, phase: s.ph, wave: s.w, timer: s.tm, diff: s.df, lives: s.lv, blocked, dist: flow(blocked, [m.exit]), buildVersion: s.bv + 1e6, open: m.gates.map((_, i) => i).filter(i => s.og & (1 << i)),
    units: new Map(units.map(u => [u.cell, { ...u, cd: 0, spent: 0, born: 0, dmg: 0, onWall: false, full: 0, want: false, buff: NO_AURA }])),
    creeps: decodeCreeps(s.cr).map(c => ({ kind: c.kind, x: c.x, y: c.y, tx: Math.round(c.x), ty: Math.max(0, Math.round(c.y)) }) as Creep),
  });
}

export const PLURAL: Record<CreepKind, string> = { kobold: 'Kobolde', imp: 'Wichtel', wolf: 'Wölfe', troll: 'Trolle', harpy: 'Harpyien', ogre: 'Oger', king: 'Moorkönige' };
const percent = (n: number) => `${Math.round(n * 100)}\u00a0%`;
const foes = (k: CreepKind, n: number) => (n > 1 ? `${n} ${PLURAL[k]}` : k === 'king' ? `den ${CREEPS[k].name}` : `einmal ${CREEPS[k].name}`);

/** Was zu tun ist, in einer Zeile. */
export function headline(a: Advice, gold: number): string {
  const name = UNITS[a.kind].name; if (a.act === 'ready') return 'Welle starten';
  if (a.act === 'row') return a.cost > gold ? `Auf ${a.cells.length} Palisaden sparen` : a.cells.length > 1 ? `${a.cells.length} Palisaden setzen` : 'Palisade setzen';
  if (a.act === 'up') return a.cost > gold ? `Auf Ausbau sparen: ${name}, Stufe ${a.level}` : `${name} auf Stufe ${a.level} ausbauen`;
  return a.cost > gold ? `Sparen: ${name}` : `${name} aufstellen`;
}
/** Wieso das jetzt hilft, in höchstens drei kurzen Sätzen. */
export function because(a: Advice): string {
  const w = a.why, d = UNITS[a.kind];
  if (a.act === 'ready') return 'Dein Gold ist verbaut.' + (w.bonus ? ` Sind alle bereit, gibt es ${w.bonus} Gold dazu.` : '');
  if (a.act === 'row') return `Der Weg wird ${w.longer} Felder länger. So stehen Gegner zu Fuss länger vor deinen Leuten. Die Lücke am Rand bleibt offen.`;
  if (w.reason === 'harvest') return `Bringt nach jeder Welle ${w.bonus} Gold und hat den Preis nach ${Math.ceil(d.cost / w.bonus)} Wellen wieder drin.`;
  if (w.reason === 'help') {
    const x = d.aura, k = UP_AURA[a.level - 1], l = x ? [x.dmg && `${percent(x.dmg * k)} mehr Schaden`, x.haste && `${percent(x.haste * k)} mehr Tempo`, x.reach && 'mehr Reichweite', x.charge && 'schneller ihre Spezialattacke'].filter(Boolean) : [`${percent(KING_AURA.haste)} mehr Tempo`];
    return `Im Umkreis ${w.neighbours === 1 ? 'steht eine Figur' : `stehen ${w.neighbours} Figuren`}. ${w.neighbours === 1 ? 'Sie bekommt' : 'Alle bekommen'} ${l.join(' und ')}.`;
  }
  const foe = w.foe ? `Welle ${w.wave} bringt ${foes(w.foe, w.heads)}` : '', n = w.answer, lack = w.short ? 'Dafür fehlt dir noch Schaden.' : 'Mit mehr Schaden bist du auf der sicheren Seite.';
  const need = { air: `${foe}. Sie fliegen über Palisaden hinweg, und ${n === 0 ? 'noch trifft niemand' : n === 1 ? 'erst eine Figur trifft' : `${w.short ? 'nur ' : ''}${n} Figuren treffen`} in die Luft.`, armor: `${foe} mit Rüstung. Dieser Angriff durchschlägt einen Teil davon.`, swarm: `${foe}, dicht hintereinander. Dieser Angriff trifft mehrere auf einmal.`, boss: `${foe}, mit sehr viel Leben. ${lack}`, plain: `${foe}. ${lack}` }[w.reason];
  if (a.act === 'up') return `${need} Stufe ${a.level} macht ${percent(UP_DMG[a.level - 1] / UP_DMG[a.level - 2] - 1)} mehr Schaden${d.ult.from === a.level ? ` und lernt «${d.ult.name}»` : ''}.`;
  return `${need} ${w.spot === 'high' ? 'Vom Felsen aus trifft man weiter und härter.' : w.spot === 'wall' ? 'Auf der Palisade bleibt dein Weg, wie er ist.' : `Von dort liegen ${w.reach} Felder des Wegs in Reichweite.`}`;
}
