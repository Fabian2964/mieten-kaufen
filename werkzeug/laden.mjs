// Lädt die automatischen Quellen nach docs/daten/. Läuft täglich in GitHub Actions.
// Kaufpreise und Mieten je Ort lädt werkzeug/orte.py, sobald es eine neue Fassung gibt.
import { fileURLToPath } from "node:url";
import { hole, speichere } from "./holen.mjs";
import { liesHaeuserpreise, liesZinsen } from "./lesen.mjs";

const ordner = fileURLToPath(new URL("../docs/daten/", import.meta.url));

const QUELLEN = [
  async function bundesbank() {
    const url = "https://api.statistiken.bundesbank.de/rest/data/BBIM1/M.DE.B.A2C.O.R.A.2250.EUR.N?format=csv&lang=de";
    const eintraege = liesZinsen(await (await hole(url, { headers: { Accept: "text/csv" } })).text());
    return { quelle: "bundesbank", datei: "zinsen.json", stand: eintraege.at(-1)[0], eintraege };
  },
  async function haeuserpreise() {
    const url = "https://www.destatis.de/DE/Themen/Wirtschaft/Preise/Baupreise-Immobilienpreisindex/Tabellen/Haeuserpreise-Bauland.html";
    const { reihe } = liesHaeuserpreise(await (await hole(url)).text());
    return { quelle: "haeuserpreise", datei: "haeuserpreise.json", stand: reihe.at(-1)[0], eintraege: reihe };
  },
];

for (const lade of QUELLEN) {
  const daten = await lade();
  const neu = await speichere(ordner, daten);
  console.log(`${daten.quelle}: Stand ${daten.stand}, ${daten.eintraege.length} Einträge, ${neu ? "aktualisiert" : "unverändert"}`);
}
