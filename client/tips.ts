// Strategie-Tipps je Volk für die Wartehalle. Wer ein Volk umbaut, tauscht hier seine Sätze aus.
// Zahlen kommen aus `config.ts`, damit sie nach dem Balancen noch stimmen. Jeder Tipp muss mit den Regeln in `sim.ts` übereinstimmen.
import { BLAST, GROWTH, UNITS, WAVES } from '../shared/config.ts';
import type { RaceId } from '../shared/config.ts';

const percent = (n: number) => `${Math.round(n * 100)}\u00a0%`;
const air = WAVES.findIndex(w => w.groups.some(g => g.kind === 'harpy')) + 1;   // erste Welle mit Fliegenden
const { gard, altar } = UNITS;

export const TIPS: Record<RaceId, string[]> = {
  // Glutklan
  0: [
    'Stell das Flammenrohr ans Ende einer geraden Strecke. So trifft sein Feuer mehrere Gegner hintereinander.',
    `Spar früh auf Hammerritter. Wen nur ein Köhler anzündet, der explodiert mit ${percent(BLAST.weak)} der Kraft.`,
    `Explosionen treffen keine Harpyien. Stell bis Welle ${air} Kanonierinnen auf.`,
  ],
  // Dornhain
  1: [
    `Stell deine Leute früh auf. Jede überstandene Welle macht sie ${percent(GROWTH.step)} stärker, bis zu ${percent(GROWTH.step * GROWTH.max)}.`,
    'Lass alte Leute stehen und bau sie aus. Beim Entlassen geht ihr Wachstum verloren, beim Umziehen nicht.',
    `Beginn mit ein paar Rübenbäuerinnen. Jede bringt ${gard.harvest} Gold pro Welle und hat ihren Preis nach ${Math.ceil(gard.cost / gard.harvest)} Wellen zurück.`,
  ],
  // Firnvolk
  2: [
    'Fürs Einfrieren zählt jeder Treffer gleich viel. Stell darum billige Eisfischer neben deine Ritter.',
    'Verteil Nordlichtschamaninnen über den ganzen Weg. Zwei am gleichen Ort bremsen nicht stärker als eine.',
    'Stell den Mammutreiter in eine Kehre. Er stampft rundherum und trifft den Weg auf beiden Seiten.',
  ],
  // Schattenhof
  3: [
    'Seelenjägerinnen treffen Gegner unter 40\u00a0% Leben viel härter. Stell sie am Weg hinter die Knochenritter.',
    'Stell das Beinhaus höchstens 3 Felder neben den Weg. Weiter weg kommt kein Skelett heraus.',
    `Stell den Seelenaltar neben Ritter und Magier der Stufe 3. Ihre Spezialattacke lädt dort ${percent(altar.aura!.charge)} schneller.`,
  ],
};
