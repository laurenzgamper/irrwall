// Wer trifft wie: welche Reaktion zu welchem Turm gehört, und wie lange sie nachwirkt. Reine Darstellung, am Spiel ändert sich nichts.
import { UNITS } from '../../shared/config.ts';
import type { CreepKind, FolkKind } from '../../shared/config.ts';
import { LASTS } from './creeps.ts';
import type { Blow, Struck } from './creeps.ts';

/** Reaktion je Volk, und wo ein Turm davon abweicht. Häuser und das Beinhaus treffen niemanden selbst. */
const RACE: Blow[] = ['feuer', 'dorn', 'kalt', 'seele'], OWN: Partial<Record<FolkKind, Blow>> = { hammer: 'stoss', kingF: 'stoss', pump: 'stoss', mammoth: 'stampf' };
export const blowOf = (kind: FolkKind): Blow => OWN[kind] ?? RACE[UNITS[kind].race];
/** Wie schwer sich ein Gegner aus dem Tritt bringen lässt. */
const WEIGHT: Record<CreepKind, number> = { kobold: 1, imp: 0.9, wolf: 1.1, harpy: 1, troll: 1.7, ogre: 2.6, king: 3.2 };
/** Was ein Gegner gerade spürt. `fire` und `stiff` steigen und fallen weich. */
export interface Feel { struck: Struck | null; fire: number; stiff: number }
export const feel = (): Feel => ({ struck: null, fire: 0, stiff: 0 });
/** Ein Einschlag. `dx`, `dz` zeigen vom Turm zum Gegner, `yaw` ist seine Blickrichtung. Ein schwächerer Treffer unterbricht keinen stärkeren, sonst zuckt er im Dauerfeuer nur noch. */
export function strike(q: Feel, how: Blow, rank: number, foe: CreepKind, dx: number, dz: number, yaw: number) {
  if (how === 'kalt' || how === 'stampf') q.stiff = Math.min(1, q.stiff + 0.24); if (how === 'feuer' && q.fire > 0.4) return;
  const amp = Math.min(1.15, (0.65 + rank * 0.22) / WEIGHT[foe]), s = q.struck, l = Math.hypot(dx, dz) || 1, c = Math.cos(yaw), n = Math.sin(yaw); if (amp < 0.2 || (s && s.t < LASTS[s.how] * (amp > s.amp * 1.3 ? 0.25 : 0.75))) return;
  q.struck = { how, t: 0, amp, x: (dx * c - dz * n) / l, z: (dx * n + dz * c) / l };
}
/** Lässt die Zeit laufen. Wer eingefroren war, ist danach wieder beweglich. */
export function wear(q: Feel, dt: number, burning: boolean, iced = false) {
  if (q.struck && (q.struck.t += dt) > LASTS[q.struck.how]) q.struck = null; q.fire += ((burning ? 1 : 0) - q.fire) * (1 - Math.exp(-dt * 7)); if (q.fire < 0.004) q.fire = 0; q.stiff = iced ? 0 : Math.max(0, q.stiff - dt * 0.22);
}
