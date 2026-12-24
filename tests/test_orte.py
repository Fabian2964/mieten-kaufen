"""Prüft werkzeug/orte.py mit fiktiven Tabellen, ohne Netz."""
import sys
import tempfile
import unittest
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "werkzeug"))
import orte

BLAETTER = {"Zip": "zipcodeid", "Munic": "gid2019", "Distr": "kid2019"}
GEMEINDEN = {"codes": ["01001000", "01002000"], "gem": [{"name": "Astadt", "pop": 9000}, {"name": "Bdorf", "pop": 100}]}
PLZ = {"10001": {"c": [4000000, 3000000], "g": [[0, 1.0]]}, "10002": {"c": [4001000, 3000000], "g": [[0, 1.0]]}, "10003": {"c": [4002000, 3000000], "g": [[1, 1.0]]}}


def tabelle(ordner, name, zeilen, mittel=1000):
    with pd.ExcelWriter(ordner / f"RWIGEOREDX_{name}_V99_PUF_YEAR_ABS.xlsx") as x:
        for blatt, spalte in BLAETTER.items():
            d = [{spalte: k, "pindex2024": a, "NOBS2024": 200, "pindex2025": b, "NOBS2025": n} for k, a, b, n in zeilen.get(blatt, [])]
            d.append({spalte: "Weighted Mean", "pindex2024": mittel, "pindex2025": mittel})
            pd.DataFrame(d, columns=[spalte, "pindex2024", "NOBS2024", "pindex2025", "NOBS2025"]).to_excel(x, sheet_name=f"{blatt}_RegionEff_abs_yearly", index=False)


class Orte(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.ordner = Path(self.temp.name)

    def baue(self, kauf, miete):
        tabelle(self.ordner, "APPURC", kauf)
        tabelle(self.ordner, "HOUPURC", {})
        tabelle(self.ordner, "APRENT", miete, 10)
        ergebnis, verlauf = orte.baue(*orte.lies_alle(self.ordner), PLZ, GEMEINDEN, {"01001": 5, "01002": 3})
        return {o["p"]: o for o in ergebnis["orte"]}, ergebnis, verlauf

    def test_kaufpreis_und_miete_stammen_vom_selben_gebiet(self):
        kauf = {"Zip": [("10001", 3000, 3100, 150), ("10002", 3000, 9999, 60)], "Munic": [("01001000", 2000, 2100, 500)], "Distr": [("01001", 1900, 1950, 900)]}
        miete = {"Zip": [("10001", 9, 9.5, 150), ("10002", 9, 9.5, 150)], "Munic": [("01001000", 8, 8.5, 500)], "Distr": [("01001", 7, 7.5, 900), ("01002", 6, 6.5, 900)]}
        o, ergebnis, verlauf = self.baue(kauf, miete)
        self.assertEqual(o["10001"]["w"], ["p10001", 3100, 9.5])
        self.assertEqual(o["10002"]["w"], ["g01001000", 2100, 8.5])  # zu wenige Inserate in der Postleitzahl
        self.assertEqual(o["10003"]["w"], ["k01002", None, 6.5])  # Kreis ohne Kaufpreise
        self.assertEqual([o["10001"]["b"], o["10003"]["b"]], [5, 3])  # Klasse der Bevölkerungsprognose im Kreis
        self.assertEqual([s["o"] for s in ergebnis["staedte"]], ["Astadt"])
        self.assertEqual(verlauf["01"]["p10001"]["kw"], [3000, 3100])
        self.assertEqual(verlauf["de"]["d"]["mr"], [10, 10])

    def test_bricht_bei_anderer_einheit_ab(self):
        with self.assertRaisesRegex(SystemExit, "unplausibl"):
            self.baue({"Zip": [("10001", 3, 3.1, 150)]}, {})

    def test_bricht_bei_neuem_aufbau_ab(self):
        tabelle(self.ordner, "APPURC", {})
        datei = next(self.ordner.glob("*APPURC*"))
        with self.assertRaisesRegex(SystemExit, "Aufbau"):
            orte.lies_blatt(datei, "Zip_RegionEff_abs_yearly", "plz_neu", 5, "kw")


if __name__ == "__main__":
    unittest.main()
