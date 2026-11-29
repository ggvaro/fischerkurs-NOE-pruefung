# Fischerkurs NÖ – Prüfungstrainer

Lernkarten für die Fischerprüfung in Niederösterreich (326 Fragen, Angular 20).

## Funktionen

- **Lernen**, **Fehler wiederholen** (nur zuletzt falsch beantwortete Fragen) und **Probeprüfung** (zufällige Auswahl)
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
