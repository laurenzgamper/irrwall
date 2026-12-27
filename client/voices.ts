// Was die Leute sagen, wenn man sie hinstellt oder anklickt. Kurz halten, sie arbeiten.
import type { FolkKind } from '../shared/config.ts';
export const VOICES: Record<FolkKind, string[]> = {
  coal: ['Schon wieder ich?', 'Heiss und fettig!', 'Ich hab noch Kohle.'], cannon: ['Ohren zuhalten!', 'Wo fliegt was?', 'Das gibt Federn.'], hammer: ['Platz da!', 'Wer hat den Amboss?', 'Ich klopfe an.'],
  pipe: ['Pump, du Esel!', 'Nicht in den Wind!', 'Wer will gegrillt?'], ember: ['Wird warm hier.', 'Brennt schön.', 'Ein Funke reicht.'], kingF: ['Kniet, oder brennt.', 'Mein Berg. Meine Regeln.', 'Holt mir den Drachen.'],
  gard: ['Alles aus eigenem Anbau.', 'Wer will Gemüse?', 'Meine schönen Rüben!'], star: ['Ich sehe sie schon.', 'Leise jetzt.', 'Flieg nur, flieg.'], root: ['Hrrrm.', 'Ich war hier zuerst.', 'Langsam. Aber fest.'],
  pump: ['Der ist reif!', 'Noch einer, noch einer!', 'Triffst du auch mal?'], stag: ['Der Wald schaut zu.', 'Sie kommen, ich hör sie.', 'Lauft, Geister.'], kingD: ['Der Wald steht auf.', 'Ihr steht auf meinem Moos.', 'Meine Herde ist hungrig.'],
  fish: ['Der ist ganz frisch.', 'Heute beissen sie.', 'Kalt? Welche Kälte?'], spear: ['Halt still.', 'Einer reicht.', 'Guter Wind heute.'], bear: ['Ich hab geschlafen!', 'Hunger.', 'Umarmung?'],
  mammoth: ['Hüa! Äh, brr!', 'Er heisst Flöckchen.', 'Festhalten!'], aurora: ['Seht nach oben.', 'Es wird still.', 'Atmet langsam.'], kingI: ['Kein Schritt weiter.', 'Ich habe Zeit.', 'Der Winter bin ich.'],
  grave: ['Ich hab schon ausgehoben.', 'Liegt sich gut hier.', 'Wer ist der Nächste?'], soul: ['Du bist auf meiner Liste.', 'Psst.', 'Nur ein Schnitt.'], bone: ['Klapper.', 'Mir fehlt eine Rippe.', 'Knochenarbeit.'],
  crypt: ['Aufstehen, Leute!', 'Tür zu, es zieht.', 'Wer hat meine Rippe?'], void: ['Es schaut zurück.', 'Da war mal ein Stern.', 'Tritt näher.'], kingS: ['Alles gehört am Ende mir.', 'Löscht das Licht.', 'Ich war schon tot. Langweilig.'],
  forge: ['Scharf wie nie!', 'Wer hat Lust auf Muskelkater?', 'Pling. Pling. Pling.'], inn: ['Erst essen, dann kämpfen!', 'Suppe ist fertig!', 'Anschreiben gibts nicht.'], lamp: ['Ich seh sie von hier!', 'Licht an!', 'Drei Hügel weiter, da kommt was.'], altar: ['Alles für die Seele.', 'Nicht auf die Kerzen treten.', 'Er hat eben genickt!'],
};
