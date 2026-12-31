# Irrwall

Koop-Tower-Defense im Browser für 1 bis 8 Leute, gebaut für den Desktop. Arbeitstitel.

Vier Völker verteidigen eine Quelle gegen 15 Wellen. Jedes hat Bauern, Schützen, Ritter, Magier, ein Haus und einen König, dazu eine eigene Regel und ein Gerät, das nur dieses Volk besitzt. Palisaden lenken die Gegner durch dein Labyrinth. Zu mehreren hat jede Person eine eigene Bahn, vor der Quelle verteidigen alle gemeinsam.

## Starten

Du brauchst Node 22 oder neuer.

```sh
npm install
npm run dev        # baut und startet http://localhost:8787
```

Öffne zwei Browserfenster, klicke im ersten auf «Koop-Raum öffnen» und gib den Code im zweiten ein.

## Auf Cloudflare laden

Ein kostenloses Konto genügt. Es gibt zwei Wege:

- **Aus GitHub:** Im Cloudflare-Dashboard «Workers & Pages», «Create», «Import a repository» wählen. Build-Befehl `npm run build`, Deploy-Befehl `npx wrangler deploy`. Danach geht jede Änderung auf `main` von selbst online.
- **Vom eigenen Rechner:** `npx wrangler login`, dann `npm run deploy`.

Cloudflare zeigt danach die Adresse, etwa `https://irrwall.<konto>.workers.dev`. Der Knopf «Kopieren» im Raum erzeugt einen Link, der den Code schon enthält.

In einem anderen Konto brauchst du eine eigene Datenbank: `npx wrangler d1 create irrwall-feedback`, dann die Nummer in `wrangler.jsonc` eintragen. Die Tabelle legt der Worker selbst an.

Im Gratisplan reichen die 13'000 GB-s pro Tag für rund 28 Raumstunden, weil jeder Raum 128 MB belegt. Ein Raum rechnet nur, solange jemand verbunden ist. Leere Räume enden nach einer Minute, Räume ohne Spielstart nach fünf.

## Feedback aus dem Spiel

Der Knopf «Feedback» schreibt Wünsche und Reklamationen in die Datenbank `irrwall-feedback`. Die letzten zwölf stehen mit Stand und Antwort im Spiel. Der Leistungstest legt dort seine Messwerte ab (`typ = 'messung'`).

Ein Feedback-Job liest neue Einträge, baut klare Wünsche ein und trägt Stand und Antwort nach. Was er darf, steht in `docs/technik.md`.

## Steuerung

| Taste | Wirkung |
|---|---|
| 1 oder Q | Palisade, mit gedrückter Maustaste ganze Reihen |
| 2 bis 8 | Bauer, Schütze, Ritter, Eigenart, Magier, Haus, König |
| Klick auf eine Figur, dann E, G, F oder X | ausbauen, umziehen, Spezialattacke, entlassen |
| Leertaste | bereit für die nächste Welle, auch schon während der laufenden |
| F | alle bereiten Spezialattacken auslösen |
| G | den anderen eine Stelle zeigen |
| T | Tempo der Welle: 1×, 2× oder 4×. Im Koop stellt es um, wer den Raum eröffnet hat |
| C | ganze Karte oder eigene Bahn |
| Mausrad | auf die Stelle unter dem Zeiger zoomen |
| W A S D oder Pfeiltasten | Kamera verschieben |
| Karte greifen und ziehen | verschieben, mit jeder Maustaste. Hältst du eine Palisade in der Hand, malt die linke Taste |
| Umschalttaste und rechte Maustaste | drehen |
| Rechtsklick oder Esc | Auswahl aufheben |
| H | Trainer ein und aus: rät zum nächsten Schritt und sagt, wieso |
| R | den Rat des Trainers ausführen |
| P | Pause, nur wer allein spielt. Bauen geht weiter |

Mit den Fingern:

| Geste | Wirkung |
|---|---|
| tippen | bauen oder auswählen |
| ziehen | Karte verschieben, mit einer Palisade in der Hand eine Reihe setzen |
| zwei Finger | zoomen und verschieben |
| liegen bleiben | zielen: Das Feld liegt über der Fingerspitze, Loslassen baut |

Auf dem Handy lässt sich das Spiel zum Startbildschirm hinzufügen und läuft dann ohne Browserleiste.

## Karten

In der Wartehalle wählt der Gastgeber die Lichtung oder Winterthur. In Winterthur kommt jede Bahn aus einem Stadtteil, alle zusammen verteidigen die Altstadt.

## Balance und Tests

```sh
npm run check              # Typen
npm test                   # Regeln, Karten, Raum, Grafikstufen
npm run balance            # alle Bots, allein, Normal
npm run balance -- 4 2     # zu viert, Schwer
```

Alle Werte stehen in `shared/config.ts`. «Profi» probiert vor jeder Welle 14 Baupläne aus, «Geübt» baut nach Gefühl, «Neuling» baut ungenau und nur ein halbes Labyrinth. «Trainer» tut genau, was der Trainer im Spiel rät.

## Wo steht was

| Ordner | Inhalt |
|---|---|
| `docs/` | Anforderungen, Gestaltung, Technik und das Konzept der vier Völker (`voelker.md`). Zuerst lesen, wenn du etwas änderst. |
| `shared/` | Werte, Karten und Regeln, ohne Grafik und Netzwerk |
| `worker/` | Cloudflare: ein Durable Object pro Raum, D1 für das Feedback |
| `client/` | Anzeige, Eingabe, Klang, Verbindung |
| `tools/` | Bots für die Balance |
