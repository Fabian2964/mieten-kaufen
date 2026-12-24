"""Bereitet Kaufpreise und Mieten je Ort auf: docs/daten/orte.json und docs/daten/verlauf/*.json.

Aufruf:  python werkzeug/orte.py             lädt die neueste Fassung von Zenodo und baut neu
         python werkzeug/orte.py --wenn-neu  nur, wenn es eine neuere Fassung gibt
         python werkzeug/orte.py --ordner X  nutzt schon entpackte Excel-Dateien
Bricht ab, wenn Spalten fehlen, Werte unplausibel sind oder mehr als ein Zehntel der Orte wegfällt.
"""
import argparse
import datetime
import io
import json
import re
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

import pandas as pd

ZIEL = Path(__file__).resolve().parent.parent / "docs" / "daten"
KONZEPT = 22654874  # Zenodo-Sammeleintrag, enthält alle Fassungen
ZUORDNUNG = "https://raw.githubusercontent.com/Fabian2964/adress-check/main/docs/data/"
DATEIEN = {"kw": "APPURC", "kh": "HOUPURC", "mr": "APRENT"}  # Wohnung kaufen, Haus kaufen, Wohnung mieten
PLAUSIBEL = {"kw": (300, 25000), "kh": (200, 25000), "mr": (3, 45)}
AB_JAHR = 2008
UMBENANNT = {"06415000": "06435014"}  # Hanau ist seit 2026 kreisfrei, Preise und Prognose nutzen noch den alten Schlüssel
MIN_INSERATE_PLZ = 100  # darunter schwanken Werte einzelner Postleitzahlen zu stark, dann gilt die Gemeinde


def hole(url):
    with urllib.request.urlopen(url, timeout=300) as antwort:
        return antwort.read()


def neueste_fassung():
    treffer = json.loads(hole(f"https://zenodo.org/api/records?q=conceptrecid:{KONZEPT}&sort=mostrecent&size=1"))["hits"]["hits"]
    if not treffer:
        raise SystemExit("Zenodo: Datensatz nicht gefunden")
    return treffer[0]


def lies_blatt(datei, blatt, spalte, breite, art):
    d = pd.read_excel(datei, sheet_name=blatt)
    jahre = sorted(int(c[6:]) for c in map(str, d.columns) if re.fullmatch(r"pindex\d{4}", c))
    if spalte not in d or not jahre or any(f"NOBS{j}" not in d for j in jahre):
        raise SystemExit(f"{datei.name}/{blatt}: Aufbau hat sich geändert")
    jahre = [j for j in jahre if j >= AB_JAHR]
    unten, oben = PLAUSIBEL[art]
    aus, mittel, ausreisser = {}, None, 0
    for _, z in d.iterrows():
        werte = [None if pd.isna(z[f"pindex{j}"]) else round(float(z[f"pindex{j}"]), 2 if art == "mr" else None) for j in jahre]
        if any(w is not None and not unten <= w <= oben for w in werte):
            ausreisser += 1
            werte = [w if w is not None and unten <= w <= oben else None for w in werte]
        kennung = str(z[spalte]).strip()
        if kennung == "Weighted Mean":
            mittel = werte
        elif kennung.isdigit():
            aus[kennung.zfill(breite)] = (werte, 0 if pd.isna(z[f"NOBS{jahre[-1]}"]) else int(z[f"NOBS{jahre[-1]}"]))
    if mittel is None:
        raise SystemExit(f"{datei.name}/{blatt}: Zeile Weighted Mean fehlt")
    if ausreisser > 0.02 * len(d):  # einzelne Ausreißer fallen weg, viele deuten auf eine andere Einheit hin
        raise SystemExit(f"{datei.name}/{blatt}: {ausreisser} von {len(d)} Zeilen mit unplausiblen Werten")
    return jahre, aus, mittel


def lies_alle(ordner):
    reihen, deutschland, jahre = {}, {}, None
    for art, name in DATEIEN.items():
        treffer = sorted(ordner.rglob(f"RWIGEOREDX_{name}_V*_PUF_YEAR_ABS.xlsx"))
        if not treffer:
            raise SystemExit(f"{name}: Datei fehlt")
        for stufe, blatt, spalte, breite in (("p", "Zip", "zipcodeid", 5), ("g", "Munic", "gid2019", 8), ("k", "Distr", "kid2019", 5)):
            j, werte, mittel = lies_blatt(treffer[-1], f"{blatt}_RegionEff_abs_yearly", spalte, breite, art)
            if jahre not in (None, j):
                raise SystemExit("Jahre der Dateien passen nicht zusammen")
            jahre = j
            deutschland[art] = mittel
            for kennung, (reihe, anzahl) in werte.items():
                if stufe == "p" and anzahl < MIN_INSERATE_PLZ:
                    continue
                reihen.setdefault(stufe + kennung, {})[art] = reihe
    return jahre, reihen, deutschland


def waehle(reihen, stufen, kauf):
    """Feinste Ebene, auf der Kaufpreis UND Miete des letzten Jahres vorliegen, damit beide zusammenpassen."""
    for ref in stufen:
        r = reihen.get(ref, {})
        if r.get(kauf) and r.get("mr") and r[kauf][-1] is not None and r["mr"][-1] is not None:
            return [ref, r[kauf][-1], r["mr"][-1]]
    # Zu wenige Verkaufsinserate: nur die Miete, den Kaufpreis trägt der Leser ein.
    for ref in stufen:
        if reihen.get(ref, {}).get("mr", [None])[-1] is not None:
            return [ref, None, reihen[ref]["mr"][-1]]
    return None


def schluessel(ags):
    return UMBENANNT.get(ags, ags)


def baue(jahre, reihen, deutschland, plz, gemeinden, kreise):
    orte, staedte, genutzt = [], [], {}

    def klasse(ags):
        if ags[:5] not in kreise:
            raise SystemExit(f"Kreis {ags[:5]} fehlt in bevoelkerung.json")
        return {"l": ags[:2], "b": kreise[ags[:5]]}

    def eintrag(basis, stufen, land):
        for feld, kauf in (("w", "kw"), ("h", "kh")):
            wahl = waehle(reihen, stufen, kauf)
            if wahl:
                basis[feld] = wahl
            if wahl and wahl[1] is not None:
                genutzt.setdefault(land, {}).setdefault(wahl[0], {k: reihen[wahl[0]][k] for k in ("kw", "kh", "mr") if k in reihen[wahl[0]]})
        return basis

    for nummer, p in sorted(plz.items()):
        if not p["g"]:
            continue
        i = p["g"][0][0]
        ags, name = schluessel(gemeinden["codes"][i]), gemeinden["gem"][i]["name"]
        orte.append(eintrag({"p": nummer, "o": name, "x": round(p["c"][0] / 100), "y": round(p["c"][1] / 100)},
                            ["p" + nummer, "g" + ags, "k" + ags[:5]], ags[:2]) | klasse(ags))
    for ags, g in zip(map(schluessel, gemeinden["codes"]), gemeinden["gem"]):
        if g.get("pop", 0) >= 5000:
            staedte.append(eintrag({"o": g["name"], "a": ags, "e": g["pop"]}, ["g" + ags, "k" + ags[:5]], ags[:2]) | klasse(ags))
    de = {"o": "Deutschland", "l": "de", "w": ["d", deutschland["kw"][-1], deutschland["mr"][-1]], "h": ["d", deutschland["kh"][-1], deutschland["mr"][-1]]}
    return {"jahr": jahre[-1], "deutschland": de, "orte": orte, "staedte": staedte}, {**genutzt, "de": {"d": deutschland}}


def schreibe(datei, inhalt):
    datei.parent.mkdir(parents=True, exist_ok=True)
    datei.write_text(json.dumps(inhalt, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ordner", type=Path)
    ap.add_argument("--wenn-neu", action="store_true")
    a = ap.parse_args()

    quellen = json.loads((ZIEL / "quellen.json").read_text(encoding="utf-8"))
    quelle = next(q for q in quellen if q["id"] == "redx")
    fassung = neueste_fassung()
    if a.wenn_neu and fassung["id"] == quelle["zenodo"]:
        print(f"redx: Fassung {quelle['zenodo']} ist die neueste")
        return
    stand = re.search(r"-(\d{2})/(\d{4})", fassung["metadata"]["title"])
    if not stand:
        raise SystemExit(f"Zeitraum nicht erkannt: {fassung['metadata']['title']}")
    stand = f"{stand[2]}-{stand[1]}"
    if stand < quelle["stand"]:
        raise SystemExit(f"redx: Stand ging von {quelle['stand']} auf {stand} zurück")

    with tempfile.TemporaryDirectory() as temp:
        ordner = a.ordner
        if not ordner:
            ordner = Path(temp)
            datei = next(f for f in fassung["files"] if f["key"].endswith(".zip"))
            with zipfile.ZipFile(io.BytesIO(hole(datei["links"]["self"]))) as z:
                z.extractall(ordner)
        jahre, reihen, deutschland = lies_alle(ordner)
    if str(jahre[-1]) != stand[:4]:
        raise SystemExit(f"Letztes Jahr {jahre[-1]} passt nicht zum Stand {stand}")
    plz, gemeinden = (json.loads(hole(ZUORDNUNG + n)) for n in ("plz.json", "gemeinden.json"))
    kreise = json.loads((ZIEL / "bevoelkerung.json").read_text(encoding="utf-8"))["kreise"]
    orte, verlauf = baue(jahre, reihen, deutschland, plz, gemeinden, kreise)

    datei = ZIEL / "orte.json"
    if datei.exists():
        alt = json.loads(datei.read_text(encoding="utf-8"))
        zaehle = lambda d: sum("w" in o and o["w"][1] is not None for o in d["orte"])
        if zaehle(orte) < 0.9 * zaehle(alt):
            raise SystemExit(f"nur {zaehle(orte)} statt {zaehle(alt)} Orte mit Werten")
    schreibe(datei, orte)
    for land, inhalt in verlauf.items():
        schreibe(ZIEL / "verlauf" / f"{land}.json", {"jahre": jahre, "reihen": inhalt})
    quelle.update(stand=stand, abgerufen=datetime.date.today().isoformat(), zenodo=fassung["id"])
    (ZIEL / "quellen.json").write_text(json.dumps(quellen, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    stufen = pd.Series([o["w"][0][0] if o.get("w", [0, None])[1] is not None else "-" for o in orte["orte"]]).value_counts().to_dict()
    print(f"redx: Stand {stand}, {len(orte['orte'])} Postleitzahlen, Ebene Wohnung {stufen}", file=sys.stderr)


if __name__ == "__main__":
    main()
