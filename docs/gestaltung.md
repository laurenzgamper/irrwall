# Gestaltung

Diese Regeln halten das Spiel zusammen, wenn neue Figuren, Effekte oder Klänge dazukommen.

## Die vier Völker

| | Glutklan | Dornhain | Firnvolk | Schattenhof |
| --- | --- | --- | --- | --- |
| Form | eckig, Keile, Platten | Wurzeln, Blätter, Knollen, Pilze | geschliffene Kristalle | krumm, zerfetzt |
| Körperbau | breit, kurze Beine, riesige Fäuste | knorrig, jeder anders gewachsen | gross, schmal, breite Schultern | dürr, lange Arme, gebückt |
| Oberfläche | verrusst, matt | Rinde, Moos, Blatt | sauber, glänzend | schmutzig, stumpf |
| Bewegung | atmet schwer, hüpft nie | wiegt sich wie ein Baum im Wind | steht ruhig, gleitet | pendelt langsam wie an Fäden, schwebt |
| Farben | Eisen, Leder, Glut | Laub, Rinde, Blüten | Weiss, Blau, Türkis | Violett, Knochen, Giftgrün |
| Klang | Amboss, dumpfe Schläge | Zupfen, Holz, Horn | Glas, Glocken | Rasseln, Raunen, Sog |
| Augen | Iris wie Glut mit senkrechtem Schlitz, das Weisse gelblich, strenge Lider | gross, rund und feucht wie bei Tieren, wenig Weiss, jede Figur in eigener Farbe | klares Gletscherblau mit kleiner Pupille, blasses Weiss, schwere Lider | giftgrüne Iris in dunklem Augapfel, tief in der Höhle, fast ohne Weiss |
| Angriff | knallt: Funken, Feuer, Druckwelle | keimt und springt: Blüten, Wurzeln, Laub, Erde | geht gerade durch alle hindurch: Eis, Reif, Nordlicht | greift aus der Erde: Hände, Fäden, Abgrund, dann fliegt die Seele zum Turm zurück |
| Spielweise | Kettenbrand | Wachstum und Ernte | Einfrieren | Skelette |
| Nur hier | Flammenrohr | Kürbisschleuder | Mammutreiter | Beinhaus |

Prüffrage: Erkennt man das Volk am Schattenriss, ohne Farbe?

Die Formensprache steckt in den Grundkörpern `ball`, `cyl`, `cone`, `box` und `torus` in `client/gfx/folk.ts`. Neue Figuren benutzen immer diese, dann sehen sie automatisch nach ihrem Volk aus.

## Ränge

Die Grösse zeigt die Macht. Der Bauer ist 0,7 Felder gross, der König auf Stufe 3 rund 1,4 Felder breit. Grösser darf niemand werden, sonst verdeckt er die Nachbarn. In Ruhe bleibt jede Figur samt Waffe in ihrem Feld, nur der König ragt darüber hinaus. Die Grössen dafür stehen in `SNUG` (`folk.ts`). Beim Mammut ragen nur die Stosszähne über den Rand. Ob es passt, zeigt «Volles Feld» im Schauraum (`schau.html`). Den Ausbau sieht man darum am Sockel: Stufe 2 trägt einen silbernen Ring, Sterne und ein Fähnchen, Stufe 3 einen leuchtenden goldenen Ring mit Steinen und Zacken.

| Rang | Aufgabe | Effekte |
| --- | --- | --- |
| Bauer | billig, viele davon | ein kleiner Plumps, etwas Komik |
| Schütze | Luft | Geschoss mit Spur |
| Ritter | Gruppen am Boden | Risse, Druckwelle (Dornhain: Wurzeln, Firnvolk: Eisfurchen), ab Stufe 3 Spezialattacke |
| Eigenart | was nur dieses Volk kann | je nach Gerät |
| Magier | Kontrolle, Ketten | Licht, ab Stufe 3 Spezialattacke |
| Haus | verstärkt Nachbarn | leiser Runenkreis |
| König | Höhepunkt | völlig übertrieben: Boden bricht auf, Gegner fliegen |

Übertreiben ist den Mächtigen vorbehalten. Wenn schon der Bauer den Bildschirm füllt, bleibt für den König nichts übrig.

## Land und Karte

- Das Land soll weit wirken. Dafür sorgen der flache Blick (48 Grad), der weite Winkel, Wald bis zum Rand, ziehende Wolkenschatten und kleine Vögel.
- Zum Start zeigt die Kamera das ganze Land und gleitet dann zur eigenen Bahn.
- Die Lichtung ist eine Landschaft, die zufällig eine gute Karte abgibt. Jede Engstelle hat einen Grund im Gelände: eine Brücke über den Bach, ein Felsen, eine Waldzunge. Gerade Ränder und Rechtecke gibt es nur dort, wo Menschen gebaut haben, also in Winterthur.
- Hügel und Bäume vor einem Weg bleiben niedrig, dahinter dürfen sie hoch sein. `behind` in `terrain.ts` rechnet das aus.
- Anhöhen liegen ein ganzes Feld über der Wiese, haben eine steile Felskante und eine sonnengelbe Kuppe. An grösseren lehnt, wo unten Platz ist, eine Leiter. Wer jemanden in der Hand hält, sieht oben Winkel, die nach oben zeigen.
- Sümpfe sind ausgefranste Tümpel mit Moos, Schlamm und Wasserlinsen, nie Rechtecke.
- Zwischen zwei Tälern liegt ein bewachsener Grat, mindestens drei Felder breit und niedrig genug, dass er niemanden verdeckt.
- Fahnen und gestrichelte Linien in der Farbe der Person zeigen, wo eine Bahn aufhört. Das Raster erscheint nur dort, wo man bauen darf. Wer etwas in der Hand hält, sieht freie Felder hell: Wiese grün, Sumpf kräftiger, Felsvorsprünge golden.
- Winterthur ist eine ganze Stadt. Rund um die Baufelder stehen dichte Quartiere mit Strassen, dazu Wahrzeichen mit Ortsschild. Wald gibt es nur auf den Hügeln. Die Baufelder bleiben frei, gemalte Gärten und Pflaster stören niemanden.
- Wahrzeichen sind vereinfacht nachgebaut, ohne Logos und Firmennamen.
- Die Quelle steht immer frei. Auf ihr und direkt daneben baut niemand.

## Persönlichkeit

Jede Figur ist jemand. Man erkennt sie am Gesicht, auch von weit weg: helle Augen, Brauen und Mund zeigen ein Gefühl, das nur sie hat. Dazu kommt ein Merkmal, das keine andere trägt. Nichts verdeckt das Gesicht, auch nicht die Waffe oder der Bart.

Ein Auge ist immer ein ganzes Auge: ein gewölbter Augapfel, eine Iris mit Fasern und dunklem Rand, eine Pupille, ein Glanzpunkt, und Lider mit eigener Dicke, die ohne Naht in die Haut auslaufen. Das Oberlid wirft Schatten aufs Auge. Nie eine flache, leuchtende Scheibe. Auch glühende Augen behalten Pupille und Glanz, sonst überstrahlen sie zu weissen Flecken.

Gesichter sind links und rechts fast gleich: Augen auf einer Höhe und gleich gross, Mund und Nase in der Mitte, Zähne paarweise. Schief wirkt nicht lebendig, sondern verzogen. Eigen wird eine Figur durch höchstens eine Sache auf einer Seite, etwa ein Zielglas oder ein abgebrochenes Horn. «Von Hand gemacht» gilt für Körper, Waffen und Sockel, nicht für das Gesicht.

| Glutklan | Wesen | Gesicht | Merkmal | wächst mit der Stufe |
| --- | --- | --- | --- | --- |
| Köhler | buckliger, verschlagener Wicht | verrusst, eingefallene Wangen, Hakennase, breites Grinsen, Glutaugen unter der Kapuze | Gluteimer vor dem Bauch | Glut, Flammen, überquellend |
| Kanonierin | kalt, treffsicher | scharf geschnitten, schmale Lippen, ein Auge brennt hinter dem Zielglas | Mähne und Zopf wie ein Brand | eine, zwei, drei Mündungen |
| Hammerritter | jähzorniger Koloss | wulstige Brauen, gebleckte Hauer, Bart aus glimmenden Strähnen | ein Horn ist abgebrochen | Eisen, glühender Rand, Lava, Flammen auf den Schultern |
| Flammenrohr | zwei Schinder und ihr Drache | der Fette bläst mit prallen Backen, der Hagere grinst mit zu vielen Zähnen | das Rohr ist ein gegossener Drachenkopf mit offenem Rachen | Flamme rot, gelb, blau |
| Glutmagierin | hager, kalt wie ein Raubvogel | aschfahl, hohe Wangenknochen, brennende Augen, Glutrisse | das Haar ist eine stille Flamme | Kerze, Fackel, kleine Sonne |
| Vulkankönig | ein erwachter Berg | Basalt mit Lavarissen, Bart aus fliessender Lava | Hörner und eine Krone aus Felszacken | raucht, brennt, bricht aus |
| Schmiede | uralt, unermüdlich | Schmied mit Aschebart, daneben ein Drachenschädel mit glühenden Augenhöhlen | die Esse brennt im Rachen des Schädels | Rauch, Feuer, Lava läuft aus dem Maul |

Der Glutklan besteht aus Wesen, nicht aus Masken: Nase, Lider, Wangen und Lippen wachsen aus der Haut. Bedrohlich ja, albern nein. Glut kommt von innen, durch Risse, Augen und Haarspitzen. `skull` und `head` in `folk.ts` formen die Köpfe, `frame` die Körper mit Muskeln und Händen, `blaze` die Flammen. Die Formen selbst rechnet `flesh.ts`.

| Dornhain | Wesen | Gesicht | Merkmal | wächst mit der Stufe |
| --- | --- | --- | --- | --- |
| Rübenbäuerin | selbst eine alte Rübe, gutmütig | der Kopf ist die Rübe: violett am Scheitel, grosse violette Augen, das Kinn läuft in eine Wurzel aus | das Haar ist Rübenkraut | Kraut und Korb, am Schluss eine Riesenrübe und gelbe Blüten |
| Sternschützin | eine Schleiereule, still und wach | heller Gesichtsschleier, grosse Augen wie Bernstein, Schnabel, Blattohren | der Bogen ist ein lebender Ast | kahl, belaubt, blühender Doppelbogen |
| Eichenritter | brummig, geduldig | ein Baumstrunk: Astlöcher, in denen es glimmt, ein abgebrochener Ast als Nase, Bart aus Moos | auf ihm wächst ein Baum | Schössling, junger Baum, alte Eiche mit Vogel, Eicheln und Pilzen |
| Kürbisschleuder | ein Eichelwicht und ein Pilzwicht | der eine eine dicke Eichel mit Hut und Schnauz aus Eichenlaub, der andere ein dürrer Fliegenpilz mit spitzem Mund | die Schleuder ist ein gebogener junger Baum | der Kürbis, am Schluss glüht er zwischen den Rippen |
| Hirschruferin | halb Frau, halb Reh | Rehkopf, dunkle Augen mit Wimpern, helle Tupfen | Stab mit leuchtender Samenlaterne | Geweih mit mehr Enden, Laub, Blüten |
| Hirschkönig | der alte Wald selbst | schwerer Hirschkopf, Bernsteinaugen mit liegender Pupille, helle Halsmähne | riesiges Geweih | kahl, belaubt, in Blüte mit einem Vogel |
| Wirtshaus | ein hohler Baum, der lacht | Fenster als Augen, Schnauz aus Moos | Dach aus einem Pilzhut, davor die Wirtin, eine Igelin | je Stufe eine Laterne mehr |

Beim Dornhain ist alles gewachsen: Stufe 1 treibt aus, Stufe 2 steht im Laub, Stufe 3 blüht. Haut ist Rinde, Haar ist Blatt oder Moos. Leuchten darf nur, was lebt: Astlöcher, Samen, Harz und Blüten. Kein Kopf ist menschlich, niemand zeigt Zähne.

Wer im Dornhain angreift, lässt etwas wachsen oder springen. Es gibt keine Explosion, keinen Blitz und keine Druckwelle. Auf jedem Getroffenen geht kurz eine Blüte auf (`bloom` in `fx.ts`).

| Dornhain | Angriff | Spezialattacke |
| --- | --- | --- |
| Rübenbäuerin | wirft von unten, die Rübe hüpft über den Boden und bleibt in der Erde stecken | |
| Sternschützin | ein Blattpfeil fliegt von einem zum nächsten | |
| Eichenritter | drückt die Arme in die Erde, eine Wurzel läuft darunter durch und packt zu | Dornenwald |
| Kürbisschleuder | der Kürbis hüpft weiter, zuletzt zerplatzt er und seine Ranken treiben aus | |
| Hirschruferin | ein Geisterreh springt aus der Laterne von einem zum nächsten | Sternenregen |
| Hirschkönig | senkt den Kopf, Geweihe stossen in einer Reihe aus dem Boden | Geisterherde |

| Firnvolk | Wesen | Gesicht | Merkmal | wächst mit der Stufe |
| --- | --- | --- | --- | --- |
| Eisfischer | uralt, wortkarg | blau gefroren, ein Tropfen an der langen Nase | der Bart fällt bis auf die Brust und ist unten zu Zapfen gefroren | der Fisch: Hering, Dorsch, Schwertfisch |
| Eisspeerin | jung, still | glatt und blass, lange weisse Wimpern | das Haar ist eine Welle, die im Brechen gefror | die Lanze, gedreht wie ein Narwalhorn |
| Bärenritter | ein alter Eisbär | schwere Brauen, schwarze Nase, Eiszapfen am Kinn | Eisplatten und Nadeln wachsen aus dem Fell | Nadeln und Krallen aus Eis |
| Mammutreiter | geduldiges Mammut, darauf ein Fellknäuel | das Mammut schaut müde, vom Reiter sieht man Augen und eine blaue Nase | Stosszähne aus blauem Eis | Stosszähne, Schnee auf dem Rücken |
| Nordlichtschamanin | schläft fast, hört alles | geschlossene Augen, leuchtende Tränen | Nordlicht weht hinter dem Kopf | Lichtschleier, Krone, Ring am Stab |
| Eiskönig | ein Gletscher, der aufgestanden ist | dunkle Höhlen, Bart wie ein gefrorener Wasserfall | die Krone bricht aus der Stirn | Grate auf den Schultern, Lanze |
| Nordlaterne | ein Leuchtturm aus Eis und sein Wärter | ein Walross mit Fernrohr und blauen Hauern | im Turm brennt Nordlicht | Turm, Zapfen, Schleier |

Beim Firnvolk ist alles gefroren, mitten in der Bewegung. Fell und Leder sind matt, Eis ist glatt und klar. Der Mund bleibt zu, die Augen sind das Klarste im Gesicht, warme Farben trägt nur, wer Fell oder Leder anhat. Eis und Sockel sind dunkler blau als das Fell, sonst wird ein volles Feld zu einer weissen Fläche.

Haar und Pelz fallen beim Firnvolk ruhig nach unten. Strähnen folgen ihren Nachbarn, Schnäuze und Brauen streichen von der Mitte nach aussen, Pelz liegt in Büscheln an und steht nirgends stachlig ab. Nur Eisnadeln dürfen in die Luft zeigen.

Wer im Firnvolk angreift, trifft alle auf einer geraden Linie. Nichts hüpft, nichts explodiert. Auf dem Weg bleibt Reif liegen, auf jedem Getroffenen zerspringt ein kleiner Eisstern (`star` in `fx.ts`).

| Firnvolk | Angriff | Spezialattacke |
| --- | --- | --- |
| Eisfischer | der Fisch schlägt auf und schlittert auf einer Eisspur unter allen durch | |
| Eisspeerin | die Lanze fliegt flach durch alle, ein Faden aus Reif bleibt in der Luft | |
| Bärenritter | die Pranke reisst drei Furchen aus Eis in den Boden | Lawine |
| Mammutreiter | stampft, Eis bricht in Ringen aus dem Boden | |
| Nordlichtschamanin | ein Vorhang aus Nordlicht rollt sich auf einer Linie aus | Himmelslanze |
| Eiskönig | stösst die Lanze auf, ein Eisgrat schiesst quer durchs Feld | Weisser Sturm |

| Schattenhof | Wesen | Gesicht | Merkmal | wächst mit der Stufe |
| --- | --- | --- | --- | --- |
| Totengräber | dürr, höflich, unheimlich | eingefallene Wangen, lange Nase, ein Auge ist blind | schiefer Zylinder, neben ihm ein frisches Grab | Kerzen auf dem Hut, Hände aus dem Grab |
| Seelenjägerin | eine Fledermaus, lautlos | grosse Ohren mit Rippen, Blatt auf der Nase, zwei Reisszähne | Sense, am Gürtel gefangene Seelen | Flügel: zu wie ein Umhang, halb offen, weit offen |
| Knochenritter | aus vielen Toten zusammengesetzt | in einer Augenhöhle ein Auge, in der anderen eine violette Flamme | schlägt mit dem eigenen Grabstein zu | Risse und Kerzen am Stein |
| Beinhaus | eine schiefe Gruft und ihre Küsterin, eine alte Ratte | die Ratte hat gelbe Nagezähne, im Dunkel der Tür sitzen zwei Augen | Wände aus Schädeln und Knochen | Kerzen am Sims, Türmchen mit Glocke |
| Leerenweberin | halb Frau, halb Spinne | blass und glatt, acht Augen | hinter ihr ein Netz mit Kokons | Netz und Kokons |
| Schattenkönig | seit tausend Jahren tot und immer noch eitel | Haut spannt über dem Schädel, gebleckte Zähne | in der Brust dreht sich ein Schwarzes Loch | Krone aus Fingern, Geisterhände |
| Seelenaltar | ein Altar zwischen den Rippen eines Riesen | davor ein kahler Geier mit Weihrauchfass | Kerzen, Wachs, aufsteigende Seelen | Seelen und Kerzen |

Beim Schattenhof ist alles tot, aber niemand gibt es zu. Haut ist fahl, Knochen ist gelblich, Stoff ist zerfetzt. Giftgrün gehört den Seelen und Augen, Violett der Magie.

Wer im Schattenhof angreift, schickt nichts zum Gegner. Es greift aus der Erde oder zieht sich um ihn zusammen, ohne Explosion und ohne Druckwelle. Danach fliegt eine Seele aus dem Getroffenen zum Turm zurück (`reap` in `fx.ts`).

| Schattenhof | Angriff | Spezialattacke |
| --- | --- | --- |
| Totengräber | unter dem Gegner geht ein Grab auf, Hände greifen nach ihm | |
| Seelenjägerin | lautlose Sicheln aus Licht schneiden durch ihn | |
| Knochenritter | rammt den Grabstein in den Boden, eine Knochenhand schliesst sich | Totenhand |
| Beinhaus | die Ratte läutet, die Tür geht auf, ein Skelett klettert heraus | |
| Leerenweberin | Fäden wickeln ihn in einen Kokon, acht Augen gehen über ihm auf | Seelensense |
| Schattenkönig | der Boden wird zum Abgrund, Geisterhände ziehen mehrere Seelen heraus | Schwarzes Loch |

Kein Tier kommt in zwei Völkern als Turm vor. Die Sternschützin ist eine Eule, darum ist die Seelenjägerin eine Fledermaus.

Haar ist nie ein Bündel gerader Stäbe. Strähnen liegen auf dem Kopf auf, fallen in Wellen und sammeln sich zu Büscheln, deren Spitzen zusammenlaufen. Auch Flammenhaar schwingt. Gerade und spitz sind nur Eisnadeln, Dornen und Stacheln.

Stärke sieht man an jeder Figur, nicht nur am König. Von Stufe 1 zu 3 wächst sie um einen Viertel (`grow` in `SNUG`), bekommt beim Glutklan Schulterplatten, Stacheln, Glutrisse und Feuer, beim Dornhain Laub, Blüten und Geweihenden, beim Firnvolk Eisnadeln, Zapfen und Schnee, beim Schattenhof Kerzen, Hände und Seelen. In Ruhe schaut jede Figur halb zum Weg und halb zur Kamera (`facing` in `scene.ts`).

Jede Figur hat einen Namen und mindestens drei Sprüche in `client/voices.ts`, höchstens sechs Wörter lang. Geräte brauchen immer eine Mannschaft, die etwas tut, während sie wartet. Bauern dürfen klagen, Könige nicht.

## Bewegung

- Jede Figur hat vier Haltungen: Ruhe, Ausholen, Schlag, Aufladen. Federn verbinden sie (`drive` in `folk.ts`). Haltungen nie hart setzen.
- Der Schlag beginnt 0,1 Sekunden vor dem Treffer, danach schwingt die Figur nach.
- Am Gegner sieht man, wer ihn trifft. Jeder Angriff löst eine eigene Bewegung aus, die Tabelle steht in `voelker.md`. Bosse wanken nur, wenn ein starker Turm zuschlägt.
- Was Stufe 3 Neues bringt, sieht man auf dem Feld: liegende Kohle, blaue Flamme, Feuerspur, Riesenrübe, platzender Kürbis, zurückkehrende Lanze, stehender Eisgrat. Was liegen bleibt, ist niedrig genug, dass man die Gegner darüber noch sieht. `leave` in `fx.ts` räumt das Älteste weg, wenn es zu viel wird.
- In Ruhe atmet jede Figur, schaut umher und verlagert das Gewicht.
- Der Schattenhof hängt wie an Fäden: Der Körper pendelt langsam, Kopf und Arme kommen verspätet nach, ab und zu legt sich der Kopf schief. Nie zittern, das wirkt albern statt unheimlich.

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
