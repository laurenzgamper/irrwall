# Gestaltung

Diese Regeln halten das Spiel zusammen, wenn neue Figuren, Effekte oder Klänge dazukommen.

## Die vier Völker

| | Glutklan | Dornhain | Firnvolk | Schattenhof |
| --- | --- | --- | --- | --- |
| Form | eckig, Keile, Platten | Kugeln, Tropfen, Pilze | geschliffene Kristalle | krumm, zerfetzt |
| Körperbau | breit, kurze Beine, riesige Fäuste | pummelig, grosser Kopf | gross, schmal, breite Schultern | dürr, lange Arme, gebückt |
| Oberfläche | verrusst, matt | weich, warm | sauber, glänzend | schmutzig, stumpf |
| Bewegung | stampft | federt | steht ruhig, gleitet | zuckt, schwebt |
| Farben | Eisen, Leder, Glut | Laub, Rinde, Blüten | Weiss, Blau, Türkis | Violett, Knochen, Giftgrün |
| Klang | Amboss, dumpfe Schläge | Zupfen, Holz, Horn | Glas, Glocken | Rasseln, Raunen, Sog |
| Spielweise | Kettenbrand | Wachstum und Ernte | Einfrieren | Skelette |
| Nur hier | Flammenrohr | Kürbisschleuder | Mammutreiter | Beinhaus |

Prüffrage: Erkennt man das Volk am Schattenriss, ohne Farbe?

Die Formensprache steckt in den Grundkörpern `ball`, `cyl`, `cone`, `box` und `torus` in `client/gfx/folk.ts`. Neue Figuren benutzen immer diese, dann sehen sie automatisch nach ihrem Volk aus.

## Ränge

Die Grösse zeigt die Macht. Der Bauer ist 0,7 Felder gross, der König auf Stufe 3 rund 1,5. Grösser darf niemand werden, sonst verdeckt er die Nachbarn. Den Ausbau sieht man darum am Sockel: Stufe 2 trägt einen silbernen Ring, Sterne und ein Fähnchen, Stufe 3 einen leuchtenden goldenen Ring mit Steinen und Zacken.

| Rang | Aufgabe | Effekte |
| --- | --- | --- |
| Bauer | billig, viele davon | ein kleiner Plumps, etwas Komik |
| Schütze | Luft | Geschoss mit Spur |
| Ritter | Gruppen am Boden | Risse, Druckwelle, ab Stufe 3 Spezialattacke |
| Eigenart | was nur dieses Volk kann | je nach Gerät |
| Magier | Kontrolle, Ketten | Licht, ab Stufe 3 Spezialattacke |
| Haus | verstärkt Nachbarn | leiser Runenkreis |
| König | Höhepunkt | völlig übertrieben: Boden bricht auf, Gegner fliegen |

Übertreiben ist den Mächtigen vorbehalten. Wenn schon der Bauer den Bildschirm füllt, bleibt für den König nichts übrig.

## Land und Karte

- Das Land soll weit wirken. Dafür sorgen der flache Blick (48 Grad), der weite Winkel, Wald bis zum Rand, ziehende Wolkenschatten und kleine Vögel.
- Zum Start zeigt die Kamera das ganze Land und gleitet dann zur eigenen Bahn.
- Die Lichtung ist eine Landschaft, die zufällig eine gute Karte abgibt. Jede Engstelle hat einen Grund im Gelände: eine Furt im Bach, ein Felsen, eine Waldzunge. Gerade Ränder und Rechtecke gibt es nur dort, wo Menschen gebaut haben, also in Winterthur.
- Hügel und Bäume vor einem Weg bleiben niedrig, dahinter dürfen sie hoch sein. `behind` in `terrain.ts` rechnet das aus.
- Sümpfe sind ausgefranste Tümpel mit Moos, Schlamm und Wasserlinsen, nie Rechtecke.
- Zwischen zwei Tälern liegt ein bewachsener Grat, mindestens drei Felder breit und niedrig genug, dass er niemanden verdeckt.
- Fahnen und gestrichelte Linien in der Farbe der Person zeigen, wo eine Bahn aufhört. Das Raster erscheint nur dort, wo man bauen darf. Wer etwas in der Hand hält, sieht freie Felder hell: Wiese grün, Sumpf kräftiger, Felsvorsprünge golden.
- Winterthur ist eine ganze Stadt. Rund um die Baufelder stehen dichte Quartiere mit Strassen, dazu Wahrzeichen mit Ortsschild. Wald gibt es nur auf den Hügeln. Die Baufelder bleiben frei, gemalte Gärten und Pflaster stören niemanden.
- Wahrzeichen sind vereinfacht nachgebaut, ohne Logos und Firmennamen.
- Die Quelle steht immer frei. Auf ihr und direkt daneben baut niemand.

## Persönlichkeit

Jede Figur hat einen Namen und mindestens drei Sprüche in `client/voices.ts`, höchstens sechs Wörter lang. Geräte brauchen immer eine Mannschaft, die etwas tut, während sie wartet. Bauern dürfen klagen, Könige nicht.

## Bewegung

- Jede Figur hat vier Haltungen: Ruhe, Ausholen, Schlag, Aufladen. Federn verbinden sie (`drive` in `folk.ts`). Haltungen nie hart setzen.
- Der Schlag beginnt 0,1 Sekunden vor dem Treffer, danach schwingt die Figur nach.
- In Ruhe atmet jede Figur, schaut umher und verlagert das Gewicht.

## Licht und Lesbarkeit

- Das Tageslicht bleibt immer gleich hell, auch bei Spezialattacken. Die Kamera wackelt nie.
- Blitze über den ganzen Bildschirm höchstens alle 1,2 Sekunden und nie stärker als 12 %. Wer im System weniger Bewegung wünscht, bekommt keine.
- Der Umhang und der Ring am Boden tragen die Farbe der Spielerin.

## Klang

- Die Musik folgt der Welle: ruhig beim Bauen (68 Schläge pro Minute, Vögel, Wind, Flöte), ab 13 Sekunden vor dem Start schneller, in der Welle 112 bis 135 mit Trommeln, danach eine aufsteigende Flöte und Ruhe.
- Das Leitinstrument wechselt mit dem eigenen Volk.
- Je mächtiger, desto tiefer und länger. Bauern bleiben leise, sonst wird es mit zwanzig davon anstrengend.
- Alles entsteht in `client/audio.ts` aus Schwingungen und Rauschen, ohne Aufnahmen.

## Von Hand gemacht

- Nichts ist ganz gerade, ganz rund oder ganz gleich. Jede Figur steht etwas schief, ist etwas grösser oder kleiner und etwas anders gefärbt als ihre Nachbarin.
- Pfähle, Wege, Felskanten und Steinplatten sind unregelmässig. Das Bauraster sieht aus wie Kiesel und Kratzer im Boden.
- Zufall hängt immer am Feld oder an der Nummer (`luck`), damit im Koop alle dasselbe sehen.
