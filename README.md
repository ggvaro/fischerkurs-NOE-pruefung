# Fischerkurs NÖ – Prüfungstrainer

Lernkarten für die Fischerprüfung in Niederösterreich (326 Fragen, Angular 20).

## Funktionen

- **Heute lernen**: Wiederholung nach Leitner-System (Box 0–4 → nach 0/1/3/7/21 Tagen wieder fällig), danach neue Fragen
- **Alle Fragen**, **Fehler wiederholen** (nur zuletzt falsch beantwortete Fragen) und **Zufallstest** (selbst bewertet, keine echte Prüfungssimulation)
- Optional: Antwort vor dem Aufdecken eintippen – die Stichwörter der richtigen Antwort werden grün (getroffen) bzw. rot (fehlend) markiert; bewertet wird trotzdem selbst
- Filter nach Thema (Recht, Fischbiologie, Fischarten, Gewässer, Gerätekunde) und Fragennummern
- Fortschritt pro Thema, gespeichert im Browser (`localStorage`)
- Tastatur: `Leertaste` Antwort zeigen, `←` falsch, `→` richtig
- Responsive, Dark Mode folgt dem System

## Entwicklung

Benötigt Node.js ≥ 20.19 (oder ≥ 22.12).

```bash
npm ci
npm start        # http://localhost:4200
npm run build    # Ausgabe in dist/quiz-app
npm test         # Karma/Jasmine (benötigt Chrome)
```

Die Fragen liegen in `src/assets/questions.json` (`id`, `number`, `topic`, `question`, `answer`).
