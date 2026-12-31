# Die vier Völker

Dieses Konzept beschreibt, wie sich jedes Volk spielen soll und welche Aufgabe jede Figur hat. Die Zahlen sind Startwerte. Massgebend ist der Code: Werte stehen in `shared/config.ts`, Regeln in `shared/sim.ts`. Weicht der Code nach einer Messung ab, gehört die neue Zahl auch hierher. Wie die Figuren aussehen und sich bewegen, steht in `gestaltung.md`.

## Grundidee

| Volk | So spielt es sich | Leitfigur | Wesen |
| --- | --- | --- | --- |
| Glutklan | dicht stellen, anzünden, Kettenreaktion auslösen | Hammerritter | jähzornig, laut, stolz auf sein Handwerk |
| Dornhain | früh pflanzen, stehen lassen, spät ernten | Eichenritter | geduldig, mürrisch, gutmütig |
| Firnvolk | wenige Kostbare, die den Weg beherrschen | Mammutreiter | ruhig, wortkarg, der Reiter überfordert |
| Schattenhof | Tote sammeln und für sich laufen lassen | Totengräber | trocken, höflich, unheimlich |

Prüffrage: Würde jemand, der zwei Völker gespielt hat, beim zweiten andere Felder wählen und in anderer Reihenfolge kaufen? Wenn nicht, unterscheiden sie sich nur in der Farbe.

Jedes Volk hat sein Revier, das kein anderes betritt: Nur der Glutklan zündet an, nur beim Dornhain wächst etwas und springen Treffer weiter, nur das Firnvolk bremst und friert mit normalen Treffern ein, nur der Schattenhof lässt Tote aufstehen und verflucht.

| | Glutklan | Dornhain | Firnvolk | Schattenhof |
| --- | --- | --- | --- | --- |
| Stark | sofort | spät | gleichmässig | nach den ersten Toten |
| Bauplatz | an Engstellen | wo es lange stehen bleibt | an langen geraden Wegstücken | wo gestorben wird |
| Schaden | verbrennt eine Fläche | springt von einem zum nächsten | durchbohrt eine Linie | trifft einen Einzelnen hart |
| Hilfe für andere | weicht Rüstung auf | lässt Nachbarn schneller wachsen | bremst und friert ein | verflucht: Ziel nimmt von allen mehr Schaden |
| Gut gegen | Horden | lange Züge | zähe Gegner hintereinander | einzelne Starke, Bosse, Schwärme als Nachschub |
| Mühe mit | Fliegenden und Rüstung | schnellen Gegnern und den ersten Wellen | vielen Kleinen | Fliegenden und den ersten Wellen |

Im Koop greifen die vier ineinander: Das Firnvolk hält die Gegner zusammen, der Glutklan weicht ihre Rüstung auf, der Schattenhof verflucht den Stärksten, und der Dornhain bringt den Dauerschaden.

## Regeln für alle

- **Wenige Türme, jeder zählt:** höchstens drei vom Gleichen, ein König pro Person. Am Schluss stehen je nach Volk sechs bis neun Türme.
- **Stufe 2** kostet nochmals den Kaufpreis und bringt 2,2-mal so viel Schaden wie Stufe 1.
- **Stufe 3** kostet das Anderthalbfache des Kaufpreises, bringt 4-mal so viel Schaden wie Stufe 1 und dazu etwas Neues.
- **Teure Türme** machen pro Gold etwas mehr Schaden als billige, damit sich das Sparen lohnt.
- **Palisaden** kosten 3 Gold.
- **Schützen** treffen Fliegende doppelt.
- **Könige** haben ihre Spezialattacke schon ab Stufe 1, Ritter und Magier ab Stufe 3.
- **Jedes Volk** muss allein durchkommen, auch gegen Fliegende.

| Rang | Glutklan | Dornhain | Firnvolk | Schattenhof |
| --- | --- | --- | --- | --- |
| Bauer | Köhler, 50 | Rübenbäuerin, 50 | Eisfischer, 75 | Totengräber, 50 |
| Schütze | Kanonierin, 100 | Sternschützin, 100 | Eisspeerin, 150 | Seelenjägerin, 100 |
| Haus | Schmiede, 150 | Wirtshaus, 150 | Nordlaterne, 200 | Seelenaltar, 150 |
| Ritter | Hammerritter, 200 | Eichenritter, 200 | Bärenritter, 300 | Knochenritter, 200 |
| Eigenart | Flammenrohr, 300 | Kürbisschleuder, 300 | Mammutreiter, 450 | Beinhaus, 300 |
| Magier | Glutmagierin, 450 | Hirschruferin, 450 | Nordlichtschamanin, 650 | Leerenweberin, 450 |
| König | Vulkankönig, 1000 | Hirschkönig, 1000 | Eiskönig, 1000 | Schattenkönig, 1000 |

In den Tabellen unten gelten Schaden, Tempo und Reichweite für Stufe 1. Tempo heisst Angriffe je Sekunde, Reichweite zählt in Feldern.

## Glutklan

Jeder Turm übernimmt einen Schritt derselben Kette: anzünden, verteilen, aufweichen, explodieren lassen.

- **Brennen:** Wer brennt, verliert 30 % seiner Rüstung, neben der Schmiede die Hälfte.
- **Explodieren:** Wer brennend stirbt, explodiert und steckt Nachbarn an.
- **Hitze:** Jede Explosion neben dem Vulkankönig macht die Leute des Glutklans 5 % schneller, höchstens 50 %. Nach 4 Sekunden ohne Explosion kühlen sie ab.

| Turm | Schaden | Tempo | Reichweite | Brand je Sekunde | Trifft |
| --- | --- | --- | --- | --- | --- |
| Köhler | 15 | 1,7 | 2,0 | 7,5 | ein Ziel am Boden |
| Kanonierin | 28 | 2 | 2,7 | 8 | kleine Fläche, auch Luft |
| Schmiede | | | 1,6 | | alle Brennenden im Umkreis |
| Hammerritter | 120 | 1,1 | 1,8 | 18 | mittlere Fläche am Boden |
| Flammenrohr | 44 | 3,3 | 2,4 | 50 | alle im Kegel am Boden |
| Glutmagierin | 185 | 1,3 | 2,5 | 180 | mittlere Fläche, auch Luft |
| Vulkankönig | 520 | 1,3 | 3,1 | 180 | grosse Fläche, auch Luft |

| Turm | Besonders | Stufe 2 | Stufe 3 |
| --- | --- | --- | --- |
| Köhler | macht kaum Schaden, aber wer brennt, zählt für alle anderen Türme | brennt stärker | die Kohle bleibt liegen und zündet die nächsten zwei an |
| Kanonierin | schiesst einen kurzen Funkenschwall statt einer Kugel | grössere Fläche | Explosionen in der Luft stecken andere Fliegende an |
| Schmiede | weicht die Rüstung Brennender auf, stärkt keine Nachbarn | Brennende verlieren 75 % Rüstung | Brennende verlieren die ganze Rüstung |
| Hammerritter | schlägt er auf einen Brennenden, springt das Feuer auf alle in der Fläche über, Kleine wirft er zurück | grössere Fläche | Spezialattacke Meteorregen |
| Flammenrohr | wird heisser, solange es bläst: bis 50 % mehr Schaden nach 3 Sekunden, nach einer Sekunde ohne Gegner von vorn | breiterer Kegel | blaue Flamme: bleibt heiss, solange noch jemand brennt |
| Glutmagierin | wer in ihrer Reichweite brennend stirbt, explodiert in doppelt so grossem Umkreis | mehr Brand | Spezialattacke Vulkan |
| Vulkankönig | treibt mit der Hitze alle an | Hitze reicht weiter | Drachenfeuer hinterlässt eine Feuerspur |

## Dornhain

Er beginnt schwächer als der Glutklan und holt mit jeder Welle auf.

- **Wachsen:** Jeder Turm macht pro überstandene Welle 6 % mehr Schaden, höchstens 60 %. Wer ausbaut, behält den Zuwachs.
- **Weiterspringen:** Jeder Treffer springt auf den nächsten Gegner über, wenn dieser höchstens 1,9 Felder entfernt ist. Mit jedem Sprung wird er einen Viertel schwächer. Pro Stufe springt er einen Gegner weiter.
- **Ernten:** Nur die Rübenbäuerin bringt Gold, jede Welle eines mehr als vorher.

| Turm | Schaden | Tempo | Reichweite | Trifft |
| --- | --- | --- | --- | --- |
| Rübenbäuerin | 22 | 1,1 | 2,5 | 2 am Boden |
| Sternschützin | 30 | 1,7 | 3,5 | 3, auch Luft |
| Wirtshaus | | | 2,3 | nur eigene Türme |
| Eichenritter | 155 | 0,7 | 2,1 | 4 am Boden |
| Kürbisschleuder | 225 | 0,45 | 1,3 bis 4,4 | 4 Aufschläge am Boden, jeder mit kleiner Fläche |
| Hirschruferin | 200 | 0,8 | 3,3 | 6, auch Luft |
| Hirschkönig | 540 | 0,8 | 4,0 | 6, auch Luft |

| Turm | Besonders | Stufe 2 | Stufe 3 |
| --- | --- | --- | --- |
| Rübenbäuerin | Ernte beginnt bei 3 Gold und steigt jede Welle um 1, bis 10. Bis Welle 7 gekauft, holt sie ihren Preis herein | doppelte Ernte | dreifache Ernte, jede fünfte Rübe ist eine Riesenrübe mit dreifachem Schaden |
| Sternschützin | der Pfeil springt von einem Fliegenden zum nächsten | reicht weiter | Doppelbogen: zwei Pfeile auf zwei Ziele |
| Wirtshaus | wer im Umkreis steht, wächst dreimal so schnell und bis 120 % | grösserer Umkreis | Nachbarn wachsen bis 200 % |
| Eichenritter | wächst doppelt so schnell wie die anderen, bis 120 %, bremst nicht | reicht weiter | Spezialattacke Dornenwald |
| Kürbisschleuder | der Kürbis hüpft nach dem Aufprall dreimal weiter, was direkt vor ihr steht, trifft sie nicht | grösserer Kürbis | der Kürbis platzt beim letzten Aufschlag in einer grossen Fläche |
| Hirschruferin | ihr Geisterhirsch wird beim Springen nicht schwächer | reicht weiter | Spezialattacke Sternenregen |
| Hirschkönig | neben ihm springt jeder Treffer zwei Gegner weiter, Spezialattacke Geisterherde | wirkt in grösserem Umkreis | die Geisterherde läuft den Weg zweimal |

## Firnvolk

Die Preise liegen höher als bei den anderen, dafür braucht es weniger Türme.

- **Durchbohren:** Jeder Angriff geht gerade durch alle hindurch und wird dabei nicht schwächer. Am Ende eines langen geraden Wegstücks trifft ein Turm darum am meisten.
- **Bremsen:** Jeder Treffer macht langsamer, je nach Turm um 30 bis 50 %.
- **Erstarren:** Wer fünfmal getroffen wurde, steckt 1,4 Sekunden im Eis. Danach zählt es von vorn.

| Turm | Schaden | Tempo | Reichweite | Trifft |
| --- | --- | --- | --- | --- |
| Eisfischer | 45 | 0,9 | 2,5 | alle bis 1,5 Felder dahinter, am Boden |
| Eisspeerin | 62 | 0,9 | 3,3 | alle bis 1,5 Felder dahinter, auch Luft |
| Nordlaterne | | | 2,3 | nur eigene Türme |
| Bärenritter | 400 | 0,7 | 2,3 | alle bis 2 Felder dahinter, am Boden |
| Mammutreiter | 750 | 0,5 | 2,5 | alle rundherum, am Boden |
| Nordlichtschamanin | 1000 | 0,6 | 3,1 | alle bis 2,5 Felder dahinter, auch Luft |
| Eiskönig | 3000 | 0,6 | 3,6 | alle auf der Linie, auch Luft |

| Turm | Besonders | Stufe 2 | Stufe 3 |
| --- | --- | --- | --- |
| Eisfischer | trifft schon in Welle 1 mehrere | reicht weiter | der Schwertfisch schlittert doppelt so weit |
| Eisspeerin | die Lanze fliegt flach durch alle | reicht weiter | die Lanze kommt zurück und trifft alle nochmals |
| Nordlaterne | wer im Umkreis steht, trifft 0,6 Felder weiter und friert Gegner nach drei statt fünf Treffern ein | grösserer Umkreis | Nachbarn frieren nach zwei Treffern ein |
| Bärenritter | seine Furchen sind breiter als die Linien der anderen, er steht am besten nahe am Weg | reicht weiter | Spezialattacke Lawine |
| Mammutreiter | trifft als Einziger nicht gerade, gehört darum in eine Kurve | stampft weiter hinaus | jeder dritte Stampfer friert alle ein |
| Nordlichtschamanin | friert schon nach drei Treffern ein, auch ohne Laterne | reicht weiter | Spezialattacke Himmelslanze |
| Eiskönig | seine Linie hört erst am Rand des Feldes auf, neben ihm friert jeder Turm nach drei Treffern ein, Spezialattacke Weisser Sturm | wirkt in grösserem Umkreis | der Eisgrat bleibt stehen und bremst alle, die durchgehen |

## Schattenhof

Er erledigt Einzelne, lässt sie als Skelette aufstehen und schickt sie den Nächsten entgegen.

- **Hinrichten:** Wer weniger als 40 % Leben hat, nimmt von allen Türmen des Schattenhofs 50 % mehr Schaden.
- **Auferstehen:** Jeder dritte Tote steht als Skelett auf und läuft den anderen entgegen. Es schlägt zweimal zu, jeder Schlag so stark wie das Leben, das der Tote hatte. Fliegende stehen nicht auf.
- **Verfluchen:** Wen die Leerenweberin trifft, der nimmt 3 Sekunden lang von allen 30 % mehr Schaden.

| Turm | Schaden | Tempo | Reichweite | Trifft |
| --- | --- | --- | --- | --- |
| Totengräber | 40 | 0,9 | 2,4 | ein Ziel am Boden |
| Seelenjägerin | 90 | 0,9 | 3,2 | ein Ziel, auch Luft |
| Seelenaltar | | | 2,5 | Skelette und eigene Türme |
| Knochenritter | 380 | 0,6 | 1,9 | ein Ziel am Boden, den Stärksten |
| Beinhaus | 260 je Schlag | alle 3,4 Sekunden ein Skelett | Weg nebenan | was dem Skelett entgegenkommt |
| Leerenweberin | 700 | 0,7 | 2,9 | ein Ziel, auch Luft |
| Schattenkönig | 2600 | 0,7 | 3,4 | ein Ziel, auch Luft, den Stärksten |

| Turm | Besonders | Stufe 2 | Stufe 3 |
| --- | --- | --- | --- |
| Totengräber | in seiner Reichweite steht jeder Zweite auf statt jeder Dritte | reicht weiter | in seiner Reichweite steht jeder auf |
| Seelenjägerin | holt Fliegende herunter | reicht weiter | nach jedem Toten schneidet sie sofort nochmals |
| Seelenaltar | Skelette, die im Umkreis aufstehen, schlagen viermal zu, Spezialattacken der Nachbarn laden schneller | grösserer Umkreis | Skelette schlagen sechsmal zu |
| Knochenritter | schlägt durch 80 % der Rüstung | reicht weiter | Spezialattacke Totenhand |
| Beinhaus | seine Skelette kommen auch, wenn noch niemand gestorben ist | Skelette schlagen dreimal zu | Skelette schlagen viermal zu |
| Leerenweberin | nimmt zuerst, wer noch nicht verflucht ist, springt nicht weiter | reicht weiter | Spezialattacke Seelensense |
| Schattenkönig | erledigt Bosse, Spezialattacke Schwarzes Loch | reicht weiter | aus dem Schwarzen Loch steigen fünf Skelette |

## Gegner reagieren auf Treffer

Am Gegner sieht man, wer ihn trifft. Die Bewegung ist reine Darstellung und ändert weder Tempo noch Weg.

| Angriff | Volk | Reaktion |
| --- | --- | --- |
| Wucht, etwa der Hammer | Glutklan | wird gestaucht und taumelt zurück |
| Feuer | Glutklan | zappelt und schlägt nach den Flammen |
| Dornen und Wurzeln | Dornhain | bleibt mit den Füssen hängen und reisst sich los |
| Kälte | Firnvolk | zittert, wird mit jedem Treffer steifer und erstarrt am Ende |
| Schwerer Tritt, etwa das Mammut | Firnvolk | hüpft hoch und landet unsanft |
| Seelenmagie | Schattenhof | krümmt sich, als würde etwas aus ihm herausgezogen |

## Kaufpläne zum Messen

Die Zahl davor ist die Welle. Gerechnet auf der Lichtung, eine Person, «Normal», je 40 Partien in einer vereinfachten Probe. Beim Glutklan fehlten darin die neuen Fähigkeiten, bei den anderen die Neuheiten der Stufe 3.

| Volk | Beide Pläne | Weiter mit König | Weiter ohne König | Gewonnen mit, ohne König |
| --- | --- | --- | --- | --- |
| Glutklan | 1 Köhler und 16 Palisaden, 2 Köhler, 4 Kanonierin, 6 Kanonierin, 8 Hammerritter, 9 Schmiede | 10 Kanonierin Stufe 2, 14 Vulkankönig, 15 Glutmagierin | 12 Glutmagierin, 13 Kanonierin Stufe 2, 14 Flammenrohr und Hammerritter Stufe 2, 15 Glutmagierin Stufe 2 | 35, 35 |
| Dornhain | 1 Rübenbäuerin und 16 Palisaden, 2 Rübenbäuerin, 4 Sternschützin, 5 Rübenbäuerin, 6 Sternschützin, 8 Eichenritter, 9 Wirtshaus | 9 Sternschützin Stufe 2, 14 Hirschkönig, 15 Hirschruferin und Eichenritter Stufe 2 | 12 Hirschruferin und Sternschützin Stufe 2, 13 Kürbisschleuder, 14 Eichenritter Stufe 2, 15 Hirschruferin Stufe 2 | 37, 37 |
| Firnvolk | 1 Eisfischer und 8 Palisaden, 4 Eisspeerin, 6 Eisfischer, 7 Eisspeerin, 10 Bärenritter | 14 Eiskönig, 15 Eisspeerin Stufe 2 | 11 Eisspeerin Stufe 2, 14 Nordlichtschamanin und Nordlaterne, 15 Bärenritter Stufe 2 | 36, 40 |
| Schattenhof | 1 Totengräber und 16 Palisaden, 2 Totengräber, 4 Seelenjägerin, 6 Seelenjägerin, 8 Knochenritter, 9 Seelenaltar, 10 Seelenjägerin Stufe 2 | 14 Schattenkönig | 12 Leerenweberin, 13 Seelenjägerin Stufe 2, 14 Beinhaus und Knochenritter Stufe 2, 15 Leerenweberin Stufe 2 | 35, 37 |

Nur Bauern und Schützen, voll ausgebaut, gewinnen bei jedem Volk höchstens 6 von 40 Partien.

## Worauf man beim Messen achtet

- **Koop:** Vier Leute mit Firnvolk dürfen Gegner nicht dauernd einfrieren. Das Wirtshaus darf nicht zu stark werden, wenn alle ihre Türme darum herum stellen. Der Fluch hilft allen Türmen und zählt darum vor allem hier.
- **Sparen auf den König:** Zwischen Welle 10 und 14 kauft man kaum etwas. Der Eiskönig ist ein Wagnis, der Schattenkönig lohnt sich nur mit dem Altar daneben.
- **Schnelle Gegner:** Die Geschosse des Dornhains sollen langsam fliegen und Schnelle verfehlen können.
- **Fliegende:** Beim Glutklan treffen sie nur drei von sieben Türmen, beim Schattenhof hinterlassen sie keine Skelette.
