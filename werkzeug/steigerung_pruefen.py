"""Prüft an den Preisen seit 2008, was örtliche Unterschiede bei Preisen und Mieten erklärt (recherche/steigerungen.md).

Aufruf: python werkzeug/steigerung_pruefen.py ORDNER   (entpackte Excel-Dateien von RWI-GEO-REDX)
"""
import json
import sys
from pathlib import Path

import numpy as np

import orte

jahre, reihen, _ = orte.lies_alle(Path(sys.argv[1]))
prognose = json.loads((orte.ZIEL / "bevoelkerung.json").read_text(encoding="utf-8"))
kreise = {k[1:]: r for k, r in reihen.items() if k[0] == "k" and k[1:] in prognose["kreise"]}
MITTE = [-24, -18, -12, -6, 0, 6, 12]
dauer = prognose["bis"] - prognose["von"]


def plus(reihe, von, bis):
    a, b = reihe[jahre.index(von)], reihe[jahre.index(bis)]
    return np.log(b / a) / (bis - von) * 100 if a and b else None


def zeige(text, paare):
    p = np.array([x for x in paare if None not in x], dtype=float)
    print(f"  {text:42} Korrelation {np.corrcoef(p.T)[0, 1]:5.2f}  Wirkung {np.polyfit(p[:, 0], p[:, 1], 1)[0]:5.2f}  ({len(p)} Kreise)")


for art, name in (("mr", "Mieten"), ("kw", "Kaufpreise Wohnungen"), ("kh", "Kaufpreise Häuser")):
    print(name)
    r = {k: v[art] for k, v in kreise.items() if art in v}
    for von, bis in ((2008, 2025), (2008, 2016), (2016, 2025)):
        zeige(f"Bevölkerungsprognose und Anstieg {von}-{bis}", [(MITTE[prognose["kreise"][k]] / dauer, plus(v, von, bis)) for k, v in r.items()])
    zeige("Anstieg 2008-2016 und Anstieg 2016-2025", [(plus(v, 2008, 2016), plus(v, 2016, 2025)) for v in r.values()])
