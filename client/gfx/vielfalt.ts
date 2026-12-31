// Macht aus vielen gleichen Gegnern viele Einzelne: Farbton, Kopf, Ohren, Arme, Bauch und Schwanz fallen bei jedem etwas anders aus.
// Alles hängt nur an der Nummer des Gegners, darum sieht ihn im Koop jeder gleich. Netze und Zeichenaufrufe bleiben dieselben.
import * as THREE from 'three';
import type { CreepModel } from './creeps.ts';
import type { CreepKind } from '../../shared/config.ts';

const luck = (id: number, salt: number) => { const v = Math.sin(id * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Zahl um 1 herum, höchstens `by` daneben. */
const about = (id: number, salt: number, by: number) => 1 + (luck(id, salt) - 0.5) * 2 * by;
/** Verändert die Proportionen. Die Beine bleiben, sonst rutschen die Füsse. */
export function vary(m: CreepModel, id: number) {
  const { J } = m, head = about(id, 21, 0.09); J.head.scale.set(head, head * about(id, 22, 0.04), head);
  for (const n of ['earR', 'earL']) J[n]?.scale.set(1, about(id, 23, 0.14), about(id, 24, 0.17));
  for (const n of ['armR', 'armL']) J[n]?.scale.setScalar(about(id, 25, 0.06)); for (const n of ['wingR', 'wingL']) J[n]?.scale.setScalar(about(id, 25, 0.08));
  J.tail?.scale.set(about(id, 26, 0.16), 1, 1); J.hat?.scale.set(1, about(id, 27, 0.16), 1);
  // Nur der Rumpf selbst wird breiter oder schmaler, nicht was an ihm hängt
  const wide = about(id, 28, 0.08); for (const n of ['body', 'chest']) for (const o of J[n]?.children ?? []) if (o instanceof THREE.Mesh) o.scale.set(wide, 1, wide);
}
/** Eigener Farbton: heller oder dunkler, wärmer oder kühler. */
export const shade = (id: number) => { const k = about(id, 31, 0.13), w = (luck(id, 32) - 0.5) * 0.3; return new THREE.Color(k, k * (1 + w), k * (1 + w * 0.5 + (luck(id, 33) - 0.5) * 0.2)); };
/** Jeder Vierte trägt noch die Fassung davor. So mischen sich in späten Wellen zwei Modelle. */
export const mixed = (id: number, tier: number) => (tier > 1 && luck(id, 34) < 0.25 ? tier - 1 : tier);
/** So weit läuft er neben der Mitte des Wegs, in Feldern. Hintereinander sähe man nur den Vordersten. Breite Gegner weichen weniger aus, sonst streifen sie die Palisaden. */
export const aside = (id: number, kind: CreepKind) => (luck(id, 35) - 0.5) * { kobold: 0.56, imp: 0.62, wolf: 0.5, harpy: 0.5, troll: 0.26, ogre: 0, king: 0 }[kind];
