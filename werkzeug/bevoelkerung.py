"""Liest die Bevölkerungsprognose des BBSR je Kreis aus der veröffentlichten Karte: docs/daten/bevoelkerung.json.

Das BBSR stellt die Kreiswerte nur in einer interaktiven Anwendung bereit, als Datei gibt es die Karte mit sieben Klassen.
Die Karte wird gezeichnet, die amtlichen Kreisgrenzen darübergelegt und je Kreis die häufigste Klassenfarbe gezählt.

Von Hand aufrufen, wenn es eine neue Prognose gibt (alle paar Jahre):
    pip install pdfplumber==0.11.10 shapely numpy && python werkzeug/bevoelkerung.py
Bricht ab, wenn die Zahl wachsender und schrumpfender Kreise nicht zur Angabe des BBSR passt.
"""
import io
import json
import sys
import urllib.request
from pathlib import Path

import numpy as np
import pdfplumber
import shapely
from shapely.affinity import affine_transform
from shapely.geometry import Polygon, shape

ZIEL = Path(__file__).resolve().parent.parent / "docs" / "daten" / "bevoelkerung.json"
KARTE = "https://www.bbsr.bund.de/BBSR/DE/forschung/fachbeitraege/raumentwicklung/raumordnungsprognose/rop/download-2045/karte-bev-entw-insgesamt.pdf?__blob=publicationFile&v=4"
KREISE = ("https://sgx.geodatenzentrum.de/wfs_vg5000_1231?service=WFS&version=2.0.0&request=GetFeature"
          "&typeNames=vg5000_1231:vg5000_krs&outputFormat=application/json&srsName=EPSG:25832")
KLASSEN = [[None, -21], [-21, -15], [-15, -9], [-9, -3], [-3, 3], [3, 9], [9, None]]
# BBSR-Analysen KOMPAKT 13/2024, Seite 12: 120 Kreise wachsen um mindestens 3 %, 145 schrumpfen um mindestens 3 %
# Ein Kreis Abweichung ist erlaubt: Genau -3 % zählt im Text als schrumpfend, liegt in der Karte aber in der Klasse -3 bis 3.
WACHSEND, SCHRUMPFEND = 120, 145
DPI = 400


def hole(url):
    with urllib.request.urlopen(url, timeout=120) as antwort:
        return antwort.read()


def grenzen(flaechen):
    return shapely.total_bounds(np.array(flaechen, dtype=object))


def groesste(f):
    return max(f.geoms, key=lambda g: g.area) if f.geom_type == "MultiPolygon" else f


def passe_ein(kreise, flaechen):
    """Abbildung von Landeskoordinaten auf die Karte: erst über den Umriss, dann über die Schwerpunkte der Kreise."""
    a, b = grenzen(kreise), grenzen(flaechen)
    sx, sy = (b[2] - b[0]) / (a[2] - a[0]), (b[3] - b[1]) / (a[3] - a[1])
    m = [sx, 0, 0, sy, b[0] - sx * a[0], b[1] - sy * a[1]]
    baum, haupt = shapely.STRtree(flaechen), [groesste(k) for k in kreise]
    for _ in range(5):
        von, nach = [], []
        for k in haupt:
            lage = affine_transform(k, m)
            guete = lambda j: flaechen[j].intersection(lage).area / flaechen[j].union(lage).area
            j = max(baum.query(lage), key=guete, default=None)
            if j is not None and guete(j) > 0.5:
                von.append(k.centroid.coords[0])
                nach.append(flaechen[j].centroid.coords[0])
        x, *_ = np.linalg.lstsq(np.c_[np.array(von) / 1e6, np.ones(len(von))], np.array(nach), rcond=None)
        m = [x[0, 0] / 1e6, x[1, 0] / 1e6, x[0, 1] / 1e6, x[1, 1] / 1e6, x[2, 0], x[2, 1]]
    return m


def main():
    seite = pdfplumber.open(io.BytesIO(hole(KARTE))).pages[0]
    kreise = json.loads(hole(KREISE))["features"]
    legende = sorted((r for r in seite.rects if r["fill"] and 56 < r["x0"] < 58 and r["x1"] - r["x0"] > 10), key=lambda r: r["top"])
    if len(legende) != len(KLASSEN) or len(kreise) != 400:
        raise SystemExit("Karte oder Kreisgrenzen haben einen anderen Aufbau")
    farben = {r["non_stroking_color"] for r in legende}
    # Die Karte zählt y nach unten, Landeskoordinaten nach oben
    flaechen = [Polygon([(x, -y) for x, y in o["pts"]]).buffer(0) for o in seite.curves if o["fill"] and o["non_stroking_color"] in farben and len(o["pts"]) > 3]
    formen = [shape(k["geometry"]).buffer(0) for k in kreise]
    m = passe_ein(formen, [f for f in flaechen if f.area > 0])

    bild = np.asarray(seite.to_image(resolution=DPI).original.convert("RGB")).astype(int)
    p = DPI / 72
    muster = np.array([bild[int((r["top"] + r["bottom"]) / 2 * p), int((r["x0"] + r["x1"]) / 2 * p)] for r in legende])
    aus, unsicher = {}, []
    for k, form in zip(kreise, formen):
        lage = affine_transform(form, m)
        x0, y0, x1, y1 = (int(v * p) for v in (lage.bounds[0], -lage.bounds[3], lage.bounds[2], -lage.bounds[1]))
        x, y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        innen = shapely.contains_xy(lage, x / p, -y / p)
        abstand = np.abs(bild[y[innen], x[innen]][:, None, :] - muster[None]).max(axis=2)
        klasse = abstand.argmin(axis=1)[abstand.min(axis=1) < 6]  # Linien, Schrift und Ränder zählen nicht
        zahl = np.bincount(klasse, minlength=len(KLASSEN))
        aus[k["properties"]["ags"]] = int(zahl.argmax())
        if zahl.max() < 0.8 * zahl.sum():
            unsicher.append(k["properties"]["gen"])
    werte = list(aus.values())
    ist = sum(w > 4 for w in werte), sum(w < 4 for w in werte)
    print(f"{len(aus)} Kreise, {ist[0]} wachsend, {ist[1]} schrumpfend, unsicher: {unsicher or 'keiner'}", file=sys.stderr)
    if unsicher or abs(ist[0] - WACHSEND) > 1 or abs(ist[1] - SCHRUMPFEND) > 1:
        raise SystemExit(f"Erwartet {WACHSEND} wachsende und {SCHRUMPFEND} schrumpfende Kreise")
    ZIEL.write_text(json.dumps({"von": 2022, "bis": 2045, "klassen": KLASSEN, "kreise": dict(sorted(aus.items()))}, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
