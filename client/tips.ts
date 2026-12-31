// Strategie-Tipps je Volk für die Wartehalle. Wer ein Volk umbaut, tauscht hier seine Sätze aus.
// Zahlen kommen aus `config.ts`, damit sie nach dem Balancen noch stimmen. Jeder Tipp muss mit den Regeln in `sim.ts` übereinstimmen.
import { GROWTH, HARVEST, RISE, UNITS, WAVES } from '../shared/config.ts';
import type { RaceId } from '../shared/config.ts';

const percent = (n: number) => `${Math.round(n * 100)}\u00a0%`;
const air = WAVES.findIndex(w => w.groups.some(g => g.kind === 'harpy')) + 1;   // erste Welle mit Fliegenden

export const TIPS: Record<RaceId, string[]> = {
  // Glutklan
  0: [
    'Stell den Hammerritter hinter Köhler und Kanonierin. Er verteilt ihr Feuer auf alle, die daneben laufen.',
    `Bau eine Schmiede an den Weg, bevor Trolle und Oger kommen. Wer dort brennt, verliert ${percent(UNITS.forge.help!.melt![0])} seiner Rüstung.`,
    `Explosionen treffen keine Harpyien. Spar bis Welle ${air} auf eine Kanonierin.`,
  ],
  // Dornhain
  1: [
    `Stell deine Leute früh auf. Jede überstandene Welle macht sie ${percent(GROWTH.step)} stärker, bis zu ${percent(GROWTH.max)}.`,
    `Beginn mit einer Rübenbäuerin. Ihre Ernte wird jede Welle grösser, bis zu ${HARVEST.max} Gold.`,
    'Stell das Wirtshaus neben deine teuersten Leute. Wer dort steht, wächst dreimal so schnell.',
  ],
  // Firnvolk
  2: [
    'Stell deine Leute ans Ende einer geraden Strecke. Dort treffen sie alle, die hintereinander laufen.',
    `Spar bis Welle ${air} auf eine Eisspeerin. Der Eisfischer trifft keine Harpyien.`,
    'Stell den Mammutreiter in eine Kehre. Er stampft rundherum und trifft den Weg auf beiden Seiten.',
  ],
  // Schattenhof
  3: [
    'Stell den Totengräber dorthin, wo viele Gegner sterben. In seiner Reichweite steht jeder zweite Tote auf.',
    'Unter 40\u00a0% Leben nehmen Gegner die Hälfte mehr Schaden. Stell darum Seelenjägerinnen ans Ende des Wegs.',
    `Stell den Seelenaltar neben den Totengräber. Skelette, die dort aufstehen, schlagen ${RISE.dead + UNITS.altar.help!.bones![0]}-mal statt ${RISE.dead}-mal zu.`,
  ],
};
