// Alle Gegner im Spiel: je Art eine Datei mit ein bis drei Fassungen. Spätere Wellen bringen stärkere.
import { CREEP_KINDS, WAVES } from '../../shared/config.ts';
import type { CreepKind } from '../../shared/config.ts';
import { isBoss } from '../../shared/sim.ts';
import type { Entwurf, Tier } from './brut.ts';
import { make, netsOf, sketchOf } from './creeps.ts';
import type { CreepModel, Sketch } from './creeps.ts';
import { mixed } from './vielfalt.ts';
import { HARPYIE } from './harpyie.ts';
import { KOBOLD } from './kobold.ts';
import { MOORKOENIG } from './moorkoenig.ts';
import { OGER } from './oger.ts';
import { TROLL } from './troll.ts';
import { WICHTEL } from './wichtel.ts';
import { WOLF } from './wolf.ts';

export const GEGNER: Record<CreepKind, Entwurf> = { kobold: KOBOLD, imp: WICHTEL, wolf: WOLF, harpy: HARPYIE, troll: TROLL, ogre: OGER, king: MOORKOENIG };
export const tiers = (k: CreepKind) => GEGNER[k].names.map((_, i) => (i + 1) as Tier);
/** Welche Fassung in dieser Welle kommt. */
export const tierOf = (k: CreepKind, wave: number) => Math.max(1, GEGNER[k].from.filter(w => w <= wave).length) as Tier;
/** Welche Fassung dieser eine Gegner trägt. Hängt nur an Welle und Nummer, darum sehen im Koop alle dasselbe. */
export const guise = (k: CreepKind, wave: number, id: number) => { const t = tierOf(k, wave); return isBoss(k) ? t : (mixed(id, t) as Tier); };
/** Alles, was in dieser Welle auftreten kann. */
export const cast = (wave: number) => { const g = WAVES[wave - 1]?.groups.map(q => q.kind) ?? []; return CREEP_KINDS.filter(k => g.includes(k)).flatMap(kind => { const t = tierOf(kind, wave); return (t > 1 && !isBoss(kind) ? [t, t - 1] : [t]).map(q => ({ kind, tier: q as Tier })); }); };

const cache = new Map<string, () => CreepModel>(), draw = (k: CreepKind, t: number) => () => GEGNER[k].draw(t as Tier);
const built = (k: CreepKind, t: number, done?: Sketch) => make(k, draw(k, t), { kind: k, level: 0, owner: t }, done);
export function creep(k: CreepKind, t: number): CreepModel { let f = cache.get(k + t); if (!f) cache.set(k + t, (f = built(k, t))); return f(); }
/** Was der Hintergrund baut (`smith.ts`): den groben Gegner mit allen Gelenken, oder nur seine Netze in einer Feinheit. */
export const sketchCreep = (k: CreepKind, t: number) => sketchOf(draw(k, t)), shapeCreep = (k: CreepKind, t: number, q: number) => netsOf(draw(k, t), q);
export const creepKnown = (k: CreepKind, t: number) => cache.has(k + t);
/** Übernimmt einen Gegner aus dem Hintergrund. */
export function learnCreep(k: CreepKind, t: number, d: Sketch) { if (!cache.has(k + t)) cache.set(k + t, built(k, t, d)); }
