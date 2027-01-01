# Anforderungen

Was Irrwall können muss. Jede Anforderung hat eine Nummer, damit Issues, Merge-Requests und Tests darauf verweisen können. Wer etwas ändert, passt diese Liste im selben Merge-Request an.

## Spiel

| Nr. | Anforderung | Geprüft durch |
| --- | --- | --- |
| S1 | Tower-Defense mit eigenem Labyrinth. Palisaden lenken den Weg, der Weg lässt sich nie ganz versperren. Jede Seite muss über ihre eigene Brücke zur Mitte kommen, auch keine einzelne Brücke lässt sich zubauen. | Tests «Weg», «Stadttor» |
| S2 | Allein oder im Koop mit bis zu acht Leuten. Kopfgeld geht an alle gleich. Wer Gold verschenkt, gibt vorher den Betrag ein. | Tests «Schenken», «Kopfgeld» |
| S3 | 15 Wellen, etwa 10 bis 15 Minuten. Am Anfang fühlt man sich schwach, am Schluss mäht der König Horden nieder. | Balance-Bots |
| S4 | Vier Völker. Jedes hat sechs Ränge vom Bauern bis zum König und ein Haus, das Nachbarn verstärkt. | Test «Volk» |
| S5 | Jedes Volk hat eine eigene Regel und eine Einheit, die es nur dort gibt. Zwei Völker dürfen nie dasselbe in anderer Farbe sein. | Test «Eigenes» |
| S6 | Ein König pro Person, von allen anderen darf man beliebig viele aufstellen. Häuser wirken auch auf Leute der Mitspieler, gleiche Häuser zählen nur einmal. | Tests «König», «Häuser» |
| S7 | Schützen treffen Fliegende doppelt. Fliegende folgen zuerst der Bahn bis an ihr Ende und drehen erst dort zur Mitte ab. Bauern, Ritter und Geräte treffen nur am Boden. | Regeln in `shared/config.ts` |
| S8 | Zu mehreren hat jede Person eine eigene Bahn mit eigenem Tor und eigener Welle. Alle Bahnen sind gleich lang. | Test «Karten» |
| S9 | Bauen darf man auf der eigenen Bahn und im gemeinsamen Feld vor der Quelle. Dort fangen alle ab, was bei den anderen durchkommt. Eine Meldung und eine Zahl neben dem Namen zeigen, bei wem es eng wird. | Tests «eigene Bahn», «Überlauf» |
| S10 | Geht jemand, schliesst sich sein Tor ab der nächsten Welle, und seine Bahn steht allen offen. Wer später dazukommt, hilft überall. | Tests «eigene Bahn», «Überlauf» |
| S11 | Die Karte fühlt sich gross an: Eine Bahn füllt den Bildschirm, die ganze Karte sieht man erst mit C. | Augenschein |
| S13 | Wer auf einer Anhöhe steht, trifft 25 % härter und ein Feld weiter. Jedes Tal hat mehrere davon, die man auf den ersten Blick erkennt. Das Spiel zeigt den Vorteil schon beim Zielen. | Test «Felsvorsprung», Augenschein |
| S15 | Das gemeinsame Feld hat Gelände: Felsen zum Besetzen und Sümpfe, in Winterthur auch Furten, die alle zu Fuss bremsen. Auf der Lichtung führt über jeden Bach eine Brücke. | Tests «Sumpf», «über jeden Bach» |
| S22 | Die Lichtung wirkt wie eine gewachsene Landschaft. Bach, Felsen und Wald formen Weg und Engstellen, trotzdem geht eine enge Schlangenlinie in jedem Tal. | Test «Enge Schlangenlinie», Augenschein |
| S23 | Ein gemischtes, ausgebautes Heer schlägt viele gleiche Türme. Das entsteht über Rüstung, Preise und Wirkung, nie über ein Verbot. | Suche nach dem besten Kaufplan, siehe `voelker.md` |
| S24 | Gegner reagieren je nach Angriff mit einer eigenen Bewegung. | Augenschein in `npm run creeps` |
| S16 | Teure Leute sind ihr Geld wert: Magier und Könige machen pro Gold mehr Schaden als Bauern, Ritter werfen kleine Gegner zurück. | Balance-Bots, Test «Sumpf» |
| S17 | In der Wartehalle wählt der Gastgeber die Karte: Lichtung oder Winterthur. | Test «Winterthur» |
| S18 | Winterthur ist schematisch, aber richtig ausgerichtet: Norden ist oben, Stadtteile und Wahrzeichen liegen von der Altstadt aus gesehen in der echten Himmelsrichtung. Es gibt immer sechs Tore. Offen sind die der Mitspielenden, alle fünf Wellen kommt eines dazu. Eine Welle vorher sagt das Spiel an, woher, und die Stadt zahlt allen Gold. | Test «Winterthur» |
| S14 | Spezialattacken wenden einen Kampf, gewinnen ihn aber nicht allein. | Balance-Bots |
| S19 | Niemand wartet unnötig: Die Pause dauert 14 Sekunden, vor der ersten Welle 35. Sind alle bereit, geht es sofort los, und jede Person bekommt 1 Gold für je vier gesparte Sekunden. Ist mehr als die Hälfte bereit, bleiben noch fünf Sekunden. Jede Person hat den Schalter «Auto-Start»: Ist er an, ist sie nach jeder Welle gleich bereit. Allein fallen damit alle Pausen weg, zu mehreren erst, wenn ihn alle anhaben, und jede gesparte Pause bringt 3 Gold. Der Schalter gilt ab der nächsten Pause, bleibt in der nächsten Partie so und ist auch während der Welle zu sehen. Ein Doppelklick auf den Startknopf zählt einmal, und wer angehalten hat und startet, spielt weiter. | Tests «Pause», «Startknopf», «Auto-Start» |
| S20 | Der Schluss zeigt eine Auswertung: Spielzeit, Schaden, Besiegte, Durchgelassene, Leute, Ausbauten und Gold je Person, dazu Auszeichnungen, verlorene Leben je Welle und den Schaden je Rang. | Test «Auswertung» |
| S21 | Die Welle läuft auf Wunsch doppelt oder viermal so schnell. Das Ergebnis bleibt dasselbe wie bei 1×, die Baupause dauert immer gleich lang. Im Koop gilt das Tempo für alle, umstellen kann es, wer den Raum eröffnet hat. | Tests «Tempo», «Raum: Nur wer eröffnet hat» |
| S12 | Niemand kann Gegner dauerhaft festhalten. Nach jeder Betäubung sind sie kurz dagegen gefeit. | Test «festhalten» |

Zielwerte auf «Normal»: Bots, die nach Gefühl spielen, gewinnen auf der Lichtung zwischen 15 und 70 % ihrer Partien. Winterthur ist schwieriger, dort schaffen es Bots höchstens in einem Drittel der Partien. Wer mit Freunden spielt und sich abspricht, soll es öfter schaffen als sie. Auf «Leicht» gewinnen dieselben Bots auf der Lichtung mindestens die Hälfte, in Winterthur je nach Bot und Personenzahl zwischen 8 und 92 %. Die vier Völker liegen höchstens 20 Punkte auseinander.

Zuletzt gemessen am 1.1.2027, ohne Höchstzahl. Lichtung mit Brücken: 40 Partien allein, 24 zu zweit, 16 bis 32 zu viert, 30 zu acht; ungeübte Bots zu acht nur 4. Winterthur: 24, 10 und 5 Partien. Je Zelle: geübt, halbes Labyrinth, kein Labyrinth.

| Karte | 1 Person | 2 | 4 | 8 |
| --- | --- | --- | --- | --- |
| Lichtung | 53, 23, 5 % | 54, 4, 21 % | 69, 0, 0 % | 60, 0, 0 % |
| Winterthur | 17, –, 13 % | 0, –, 10 % | 0, –, 0 % | nicht gemessen |

Dazwischen gewinnen geübte Bots auf der Lichtung zu fünft 60 % (40 Partien), zu sechst 64 % (56) und zu siebt 67 % (30).

Geübte Bots allein auf der Lichtung, je 200 Partien. «Früh» startet jede Welle, sobald alles eingekauft ist.

| Volk | mit Pause | früh |
| --- | --- | --- |
| Glutklan | 52 % | 59 % |
| Dornhain | 55 % | 70 % |
| Firnvolk | 46 % | 57 % |
| Schattenhof | 52 % | 55 % |

Wer den Tipps folgt, gewinnt auf der Lichtung allein mit jedem Volk (17 bis 20 Leben übrig) und mit jeder Personenzahl bis acht, meist fast ohne Verluste. In Winterthur gewinnt er allein 11 oder 12 von 12 Partien, je nach Volk, der Glutklan oft nur mit 3 bis 9 Leben. Zu zweit und zu viert waren es alle vier gemessenen. Schwer ist die Stadt also vor allem für Bots, die Harpyien aus fremden Toren übersehen.

Offen: Ungeübte Bots verlieren zu mehreren fast immer, ab sechs Personen auch auf «Leicht».

Zwölf Partien streuen stark, ein Unterschied unter 25 Punkten sagt wenig. Die Bots sprechen sich nicht ab. In Winterthur drängen sich alle um die Altstadt und lassen die äusseren Bahnen offen, darum schneiden sie dort schlechter ab.

Schaden pro Gold, Durchschnitt aller Einheiten gleich 1: Bauern höchstens 1, Könige rund 2. Sonst lohnt es sich, nur Bauern aufzustellen.

## Bedienung

| Nr. | Anforderung |
| --- | --- |
| B1 | Gebaut für Computer mit Maus und Tastatur und fürs Handy mit den Fingern. Kleinere Fenster bleiben bedienbar. |
| B9 | Auf dem Handy liegen die Bauknöpfe quer rechts am Daumen, hoch unten. Im Hochformat dreht sich die Karte, damit die eigene Bahn vom Tor oben nach unten läuft. Beim Drehen des Geräts bleibt die Bahn im Bild. |
| B10 | Finger: Tippen baut oder wählt aus, Ziehen verschiebt, zwei Finger zoomen. Wer kurz liegen bleibt, zielt über der Fingerspitze. Mit der Palisade in der Hand setzt Ziehen eine Reihe. Ein Tipp knapp daneben gilt fürs nächste freie Feld. |
| B11 | Ohne Maus gibt es keine Erklärung beim Darüberfahren. Darum zeigt ein Tipp auf einen Bauknopf die Werte, und Aktionen tragen ihren Namen. |
| B12 | Solange gespielt wird, bleibt der Bildschirm an. Wer allein spielt und die Seite wechselt, findet das Spiel angehalten. |
| B15 | Wer in der Wellenvorschau auf einen Gegner klickt oder tippt, sieht Leben, Rüstung, Tempo, Gold und Schaden an der Quelle, dazu Besonderheiten und wer aus dem eigenen Volk dagegen hilft. Die Werte gelten für die laufende Welle, Schwierigkeit und Personenzahl. |
| B16 | Jeder Knopf und jeder Wert hat eine Erklärung, auch gesperrte Knöpfe. Am Computer erscheint sie beim Darüberfahren, auf dem Handy beim Tippen aufs Bild oder wenn man einen Knopf gedrückt hält. |
| B2 | Alle Texte Deutsch in Schweizer Schreibweise, kurz, ohne Fachwörter. |
| B7 | Die Maus greift die Karte: Der gepackte Punkt bleibt unter dem Zeiger, nach dem Loslassen gleitet sie kurz nach. Ein kurzer Klick baut, Ziehen baut nie, ausser mit Palisaden. |
| B8 | Wer allein spielt, kann anhalten und dabei weiterbauen. Einstellungen, Ton und Feedback sind auch im Hauptmenü. |
| B3 | Jede Absage sagt, warum etwas nicht geht. |
| B4 | Feedback-Knopf im Menü und im Spiel. Allein steht das Spiel still, solange jemand schreibt. |
| B6 | Beim Aufstellen sprechen die Figuren. Text erscheint nur bei ausgeschaltetem Ton. |
| B13 | Wer in der Wartehalle ein Volk wählt, liest darunter, wie es sich spielt, und drei kurze Tipps. Sie stimmen immer mit den Regeln im Spiel überein. |
| B14 | Während der Partie lassen sich Tipps ein- und ausschalten (Knopf «Tipps» oben rechts, Taste H, auf dem Handy im Menü). Sie nennen den nächsten Turm oder Ausbau und die Gegner, gegen die er hilft, zeigen die Stelle auf dem Feld und führen den Rat auf Knopfdruck aus. Palisaden kommen nur als allgemeiner Tipp vor, und nur bei eigenen Leuten, die dadurch mehr Weg treffen. Der Rat folgt der Lage: Gold, kommende Wellen, Karte und was schon steht. Wer allein auf Normal jedem Rat folgt, gewinnt mit jedem Volk. |
| B5 | Der Startknopf der Wartehalle ist ab 720 Pixel Höhe ohne Scrollen sichtbar. Wellentitel und Goldleiste überdecken sich ab 1280 Pixel Breite nie. |

## Technik

| Nr. | Anforderung | Geprüft durch |
| --- | --- | --- |
| T1 | Läuft auf dem Gratisplan von Cloudflare. Ein Raum ohne Leute kostet nichts. | README |
| T2 | 60 Bilder pro Sekunde auf üblichen Rechnern, vom ersten Bild an. Das Spiel beginnt mit einfacher Grafik, steigert sie, solange es flüssig bleibt, und merkt sich im Browser, was das Gerät schafft. Wird es langsamer, senkt es die Grafik selbst. | Test «quality» |
| T11 | Gegner laufen gleichmässig, allein und im Koop, bei jedem Tempo. Die Anzeige ändert nie das Ergebnis. | Tests «Gang» |
| T10 | Browser ohne `WEBGL_multi_draw`, zum Beispiel Firefox, zeichnen dieselben Bilder über Instanzen. | `#ersatz` an der Adresse |
| T3 | Ein Spielstand bleibt unter 4 KB, auch mit vier voll bebauten Bahnen. Grössere Stände gehen im Artefakt in Teilen hinaus. | Test «4 KB» |
| T4 | Gleiche Befehle ergeben die gleiche Partie. Kein Zufall in `shared/`. | Test «gleiche Partie» |
| T5 | Der Server nimmt nur gültige Befehle an und traut keinem Browser. | Test «Unsinnige Befehle» |
| T7 | Wer die Verbindung verliert oder neu lädt, bekommt seinen Platz mit Figuren und Gold zurück. | Test «Plätze» |
| T8 | Die Figuren sind so fein, wie es der Computer flüssig schafft. Ein Test im Spiel misst das. | Tests «Leistungstest» |
| T9 | Feedback und Messwerte sind auf Cloudflare und im Artefakt gleich lesbar. | Feedback-Job |
| T6 | Alle Figuren, Namen, Bilder und Klänge sind selbst gemacht. Nichts aus anderen Spielen. | Review |
