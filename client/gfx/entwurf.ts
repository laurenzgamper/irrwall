// Alle Entwürfe für neue Gegner. Der Schauraum zeigt sie neben den heutigen, im Spiel stehen sie noch nicht.
import type { CreepKind } from '../../shared/config.ts';
import type { Entwurf, Tier } from './brut.ts';
import { HARPYIE } from './harpyie.ts';
import { KOBOLD } from './kobold.ts';
import { MOORKOENIG } from './moorkoenig.ts';
import { OGER } from './oger.ts';
import { TROLL } from './troll.ts';
import { WICHTEL } from './wichtel.ts';
import { WOLF } from './wolf.ts';

export const NEU: Partial<Record<CreepKind, Entwurf>> = { kobold: KOBOLD, imp: WICHTEL, wolf: WOLF, harpy: HARPYIE, troll: TROLL, ogre: OGER, king: MOORKOENIG };
export const tiers = (k: CreepKind) => (NEU[k]?.names.map((_, i) => (i + 1) as Tier) ?? []);
/** Welche Fassung in dieser Welle kommt. 0, wenn es noch keinen Entwurf gibt. */
export const tierOf = (k: CreepKind, wave: number): Tier | 0 => { const e = NEU[k]; return e ? (Math.max(1, e.from.filter(w => w <= wave).length) as Tier) : 0; };
