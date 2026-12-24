# Werte aktualisieren

Automatisch laufen Bauzins, Häuserpreisindex und Ortspreise (`.github/workflows/aktualisieren.yml`). Von Hand gepflegt wird `docs/daten/werte.json`. Der Prüftermin steht dort in `pruefenBis`. Ist er verstrichen, schlägt der tägliche Ablauf fehl und die Seite zeigt einen Hinweis.

1. Jede Quelle aus `quellen.json` öffnen, die ein Wert nennt, und den Wert vergleichen.
2. Wert ändern, bei der Quelle `stand` und `abgerufen` anpassen, in `werte.json` `stand` und `pruefenBis` weitersetzen (höchstens sechs Monate).
3. `npm test`, `npm run pruefen` und `npm run test:e2e` ausführen.

Besonders beachten:
- **Grunderwerbsteuer:** Im Landtag von Nordrhein-Westfalen liegt ein Gesetzentwurf der FDP (Drucksache 18/21628) für 5 statt 6,5 Prozent ab 2027. Er war am 8. Dezember 2026 nicht beschlossen, die Seite rechnet mit 6,5 Prozent.
- **Instandhaltung und Verwaltung:** Die Sätze ändern sich alle drei Jahre, das nächste Mal zum 1. Januar 2029.
- **Neue Bevölkerungsprognose des BBSR:** Adresse der Karte und die Kontrollzahlen in `werkzeug/bevoelkerung.py` anpassen, ausführen, danach `werkzeug/orte.py`.
- **Neue Fassung von RWI-GEO-REDX:** `werkzeug/orte.py` baut sie selbst ein. Den Namen der Fassung in `quellen.json` danach von Hand anpassen.
