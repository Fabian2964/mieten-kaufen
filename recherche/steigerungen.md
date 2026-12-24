# Wie stark steigen Preise und Mieten je Ort?

Stand 24. Dezember 2026. Frage: Welche Voreinstellung ist für einen Vergleich über 5 bis 40 Jahre am besten begründet?

## Ergebnis

Örtliche Steigerung = 2 % + jährliches Bevölkerungswachstum im Kreis laut BBSR-Prognose bis 2045. Das ergibt 0,8 bis 2,5 % im Jahr, nach Einwohnern gewichtet 2,0 %. Es gilt für Kaufpreise und Mieten gleich. Leser können beide Werte ändern.

## Geprüfte Wege

| Weg | Urteil |
|---|---|
| Überall 2 % | Ignoriert, dass Mieten in schrumpfenden Kreisen langsamer steigen. |
| Örtlichen Anstieg seit 2008 fortschreiben | Verworfen. Der Anstieg 2008 bis 2016 sagt den Anstieg 2016 bis 2025 nicht voraus, bei Kaufpreisen ist der Zusammenhang sogar umgekehrt (Korrelation -0,52 bei Wohnungen, -0,70 bei Häusern). |
| Kreiswerte der Prognose von IW und BVR | [Methode](https://www.iwkoeln.de/presse/pressemitteilungen/pekka-sagner-wo-die-immobilienpreise-bis-2035-steigen-und-wo-nicht.html) passt, aber eine Nutzungserlaubnis für die Kreistabelle ist nicht angegeben. Sie reicht nur bis 2035 und enthält keine Mieten. Die Tabelle selbst konnten wir nicht öffnen. |
| Kreiswerte aus dem [Postbank Wohnatlas](https://www.postbank.de/unternehmen/medien/meldungen/2026/mai/hier-gewinnen-eigentumswohnungen-im-bestand-an-wert.html) | Veröffentlicht sind nur Ranglisten, keine Werte für alle Kreise. |
| Bevölkerungsprognose des BBSR | Gewählt: amtlich, alle Kreise, bis 2045, Datenlizenz Deutschland. |

## Prüfung an den Daten seit 2008

`python werkzeug/steigerung_pruefen.py ORDNER`, Preise aus RWI-GEO-REDX V17. „Wirkung“: Prozentpunkte mehr Anstieg im Jahr je 1 % Bevölkerungswachstum im Jahr.

| | 2008–2025 | 2008–2016 | 2016–2025 |
|---|---|---|---|
| Mieten | 1,07 | 0,98 | 1,15 |
| Kaufpreise Wohnungen | 1,92 | 4,72 | -0,56 |
| Kaufpreise Häuser | 0,19 | 3,34 | -2,60 |

Bei Mieten ist die Wirkung in jedem Zeitraum nahe 1. Bei Kaufpreisen schwankt sie mit den Zinsen und liegt über den ganzen Zeitraum zwischen 0,2 und 1,9. Deshalb gilt auch dort 1, unter der Annahme, dass Kaufpreise auf lange Sicht den Mieten folgen.

## Abgleich mit anderen Prognosen

- [Postbank und HWWI](https://www.postbank.de/unternehmen/medien/meldungen/2026/mai/hier-gewinnen-eigentumswohnungen-im-bestand-an-wert.html): Wohnungen bis 2035 im Schnitt 0,41 % im Jahr über der Inflation. Sachsen-Anhalt liegt 0,9 Punkte unter diesem Schnitt, Thüringen 0,6, Sachsen 0,5, Bayern 0,2 darüber. Unsere Abstände zum Bundeswert (Mittel der Kreise): -0,7, -0,8, -0,5 und +0,1.
- [BVR und IW](https://www.bvr.de/p.nsf/0/A92D54A9F273008CC1258DBD004F3A21/$FILE/BVR_VolkswirtschaftKompakt_Ausgabe_3-2026.pdf): 1,1 % über der Inflation, Kreise von etwa -4 bis +3 %.
- Beide liegen im Bundesschnitt über unseren 2 %. Wir bleiben beim Inflationsziel, weil die Auftraggeber Immobilien finanzieren und Gebäude altern.

## Geldanlage

Voreingestellt ist ein weltweiter Aktien-ETF mit 8 % im Jahr, so von Fabian am 24. Dezember 2026 festgelegt. Der MSCI World legte laut [Finanztip](https://www.finanztip.de/daily/nur-noch-6-etf-rendite-warum-du-vorsichtiger-rechnen-solltest/) von 1970 bis 2024 um 7,7 % im Jahr zu. Für die Zukunft rät Finanztip dort zu 6 %, bei einer Spanne von 4 bis 8 %. Tagesgeld (2 %) und Mischung (5 %) sind einen Klick entfernt. Die Rendite hängt nicht vom Ort ab.

## Grenzen

- Die Prognose stammt von 2024 und kennt die Entwicklung bis 2022 schon. Der Zusammenhang für frühere Jahre ist deshalb kein echter Test einer Vorhersage.
- Sieben Klassen je Kreis, ausgelesen aus der [Karte des BBSR](https://www.bbsr.bund.de/BBSR/DE/forschung/fachbeitraege/raumentwicklung/raumordnungsprognose/rop/01-start.html?pos=3) (`werkzeug/bevoelkerung.py`). Kontrolle: 120 wachsende Kreise wie vom BBSR angegeben, 144 statt 145 schrumpfende.
- Innerhalb eines Kreises gilt überall derselbe Wert.
