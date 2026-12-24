# Mieten oder kaufen?

Postleitzahl eingeben und sehen, ob sich Kaufen am eigenen Ort lohnt und wie lange man dafür bleiben muss. Statische Seite in `docs/`, alle Eingaben bleiben im Browser. Idee „Mieten oder kaufen? Der Rechner für meine Stadt“ aus dem Themenkompass.

## Was die Seite zeigt

- Vermögen von Mieter und Käufer nach jedem Jahr, vorausgefüllt mit örtlichen Preisen, Mieten und dem aktuellen Bauzins
- dasselbe Ergebnis bei 4, 6, 8 und 10 % Rendite der Geldanlage
- wie sich Kaufpreis, Miete, Zins, Preisanstieg oder Rendite ändern müssten, damit das Ergebnis kippt
- Rückblick: Was wäre aus einem Kauf im Jahr 2015 geworden, mit echten Preisen und Zinsen
- Orte im Umkreis von 30 km, in denen Kaufen gemessen an der Miete günstiger ist

Aus Artikeln verlinkbar mit Ort: `?plz=60322`.

## Daten

Quellen mit Lizenz, Stand und zulässigem Alter stehen in `docs/daten/quellen.json`, einzelne Rechengrößen in `docs/daten/werte.json`. Die Seite zeigt die Quellen an und warnt, wenn Hauptdaten zu alt sind.

| Quelle | Art | Aktualisierung |
|---|---|---|
| RWI-GEO-REDX V17 (Zenodo) | Excel, Kaufpreise und Mieten je m² aus Inseraten, 2008 bis November 2025 | `werkzeug/orte.py`, täglich Prüfung auf neue Fassung |
| Deutsche Bundesbank | CSV-Schnittstelle, Effektivzins je Monat seit 2008 | `werkzeug/laden.mjs`, täglich |
| Destatis Häuserpreisindex | HTML-Tabelle, je Quartal | `werkzeug/laden.mjs`, täglich |
| BBSR-Bevölkerungsprognose 2045 | PDF-Karte, sieben Klassen je Kreis | von Hand mit `werkzeug/bevoelkerung.py` |
| Adress-Check (eigenes Projekt) | JSON, Postleitzahl zu Gemeinde und Lage | mit `werkzeug/orte.py` |
| Steuern, Makler, Notar, Instandhaltung, Rendite | von Hand gepflegt | siehe `docs/werte-aktualisieren.md` |

Bekannte Lücken:
- Von 8.173 Postleitzahlen haben 1.108 einen eigenen Wert für Wohnungen, 1.411 den ihrer Gemeinde, 5.388 den des Kreises. In 266 gibt es zu wenige Verkaufsinserate, dort trägt der Leser den Preis ein.
- Es sind verlangte Preise, keine vereinbarten.
- Für Häuser gibt es keine eigenen Mieten, gerechnet wird mit Wohnungsmieten.
- Der Anfangsbestand der Zinsen wurde aus der [Tabelle der Bundesbank](https://www.bundesbank.de/de/statistiken/geld-und-kapitalmaerkte/zinssaetze-und-renditen/wohnungsbaukredite-an-private-haushalte-hypothekarkredite-auf-wohngrundstuecke-615036) übernommen und für die letzten 24 Monate mit dem Projekt bauzinsrechner abgeglichen. Der erste Lauf des Ablaufs „Daten aktualisieren“ ersetzt ihn durch die Schnittstelle.

## Befehle

| Befehl | Zweck |
|---|---|
| `npm start` | Vorschau unter http://localhost:8123 |
| `npm run daten` | Zinsen und Preisindex laden |
| `python werkzeug/orte.py` | Preise und Mieten je Ort neu aufbauen (vorher `pip install -r werkzeug/requirements.txt`) |
| `npm test` und `python -m unittest discover -s tests` | Rechenkern, Datenprüfung und Aufbereitung testen |
| `npm run pruefen` | zeigt, was für den Entwurf noch fehlt |
| `npm run pruefen:veroeffentlichen` | zeigt, was vor der Veröffentlichung noch fehlt |
| `npm run test:e2e` | Bedienung und Barrierefreiheit, legt Bilder in `bilder/` ab |

## Annahmen, die das Ergebnis stark prägen

Begründung in `recherche/steigerungen.md`:
- Kaufpreise und Mieten steigen bundesweit um 2 % im Jahr (Inflationsziel der EZB), je nach Bevölkerungsprognose des Kreises um 0,8 bis 2,5 %. Die Instandhaltung steigt um 2 %.
- Der Mieter legt konsequent an, voreingestellt zu 8 % vor Steuern (Aktien-ETF, Vorgabe von Fabian vom 24. Dezember 2026). Mit weniger Rendite verschiebt sich das Ergebnis deutlich zum Kaufen.
- Eigenkapital: Nebenkosten und 20 % des Kaufpreises. Anfängliche Tilgung 2 %.

## Grenzen

Nicht berücksichtigt sind Kirchensteuer, Sparerpauschbetrag, Förderung, Sondertilgung, Sonderumlagen, größere Sanierungen, Verkaufskosten und ein anderer Zins nach der Zinsbindung. Beträge sind nicht um die Inflation bereinigt. Der Rückblick nimmt für die Geldanlage die gewählte Rendite, nicht die tatsächliche der Börse. Keine Kaufempfehlung.

## Veröffentlichung

Fabian hat die freie Seite am 24. Dezember 2026 freigegeben (`projekt.json`). Jede Änderung auf `main`, die alle Prüfungen besteht, geht danach automatisch online.

Noch offen:
- Das FDZ Ruhr (RWI) bittet darum, über Veröffentlichungen mit seinen Daten informiert zu werden.
- Vor einer Nutzung hinter der Paywall oder in einem bezahlten Angebot die Bedingungen von RWI und BBSR schriftlich klären. Das Public Use File ist kostenlos für alle, eine ausdrückliche Lizenz für bezahlte Angebote nennt die Seite nicht.

## Später

- Szenarien speichern und vergleichen, Ergebnis als Link teilen
- Anschlusszins nach der Zinsbindung (Verbindung zum bauzinsrechner)
- eigene Mieten für Häuser, tatsächliche Börsenrendite im Rückblick
