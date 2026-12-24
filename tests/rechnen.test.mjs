import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { jahresmittel, ohneLuecken, rueckblick, schwelle, steigerung, steuersatz, umkreis, verlauf, vorn, vorteil, zahl } from "../docs/rechnen.js";

const basis = { preis: 400000, nebenkosten: 5, eigenkapital: 100000, zins: 3.8, tilgung: 2, miete: 400000 / 30 / 12, instand: 4000, wert: 2, mietplus: 2, kostenplus: 2, rendite: 3, steuer: 0 };

// Externes Beispiel mit denselben Annahmen: https://meine-renditeimmobilie.de/immobilienpreise/kaufen-oder-mieten/
// (abgerufen am 24.12.2026). Jahr, ab dem der Käufer mehr Vermögen hat, nach Jahresmieten und Wertsteigerung.
// Dort wird teils anders verzinst, deshalb sind bis zu zwei Jahre Abweichung erlaubt.
test("trifft die veröffentlichten Gewinnschwellen", () => {
  const veroeffentlicht = { 25: [10, 4, 3], 30: [29, 8, 4], 36: [null, 18, 5] };
  for (const [faktor, jahre] of Object.entries(veroeffentlicht)) jahre.forEach((soll, n) => {
    const ist = vorn(verlauf({ ...basis, miete: 400000 / faktor / 12, wert: n + 1 }).reihe)?.von ?? null;
    if (soll === null) assert.equal(ist, null);
    else assert.ok(Math.abs(ist - soll) <= 2, `${faktor} Jahresmieten, ${n + 1} %: ${ist} statt ${soll}`);
  });
});

test("berechnet Rate und Darlehen wie das Beispiel", () => {
  const v = verlauf(basis);
  assert.equal(v.darlehen, 320000);
  assert.equal(Math.round(v.rate), 1547); // dort "ca. 1.547 €"
  assert.ok(v.schuldenfrei > 27 && v.schuldenfrei < 29);
  assert.equal(Math.round(v.reihe.at(-1).schuld), 0);
});

test("ohne Zinsen, Steigerungen und Rendite bleibt eine einfache Rechnung", () => {
  const a = { ...basis, nebenkosten: 0, eigenkapital: 400000, zins: 0, wert: 0, mietplus: 0, kostenplus: 0, rendite: 0, instand: 0, miete: 1000 };
  // Der Käufer spart zehn Jahre lang 1.000 € Miete im Monat.
  assert.equal(Math.round(vorteil(a, 10)), 120000);
  assert.equal(vorteil(a, 0), 0);
});

test("zum Start fehlen dem Käufer genau die Nebenkosten", () => {
  assert.equal(Math.round(vorteil(basis, 0)), -20000);
});

test("Eigenkapital über dem Kaufpreis wird angelegt", () => {
  const v = verlauf({ ...basis, eigenkapital: 500000 });
  assert.equal(v.darlehen, 0);
  assert.equal(v.reihe[0].kaufen, 480000);
});

test("Steuer fällt nur auf Gewinne an", () => {
  const ohne = verlauf(basis).reihe[20].mieten, mit = verlauf({ ...basis, steuer: 25 }).reihe[20];
  assert.ok(mit.mieten < ohne && mit.mieten > ohne * 0.85);
  assert.equal(verlauf({ ...basis, rendite: 0, steuer: 25 }).reihe[20].mieten, verlauf({ ...basis, rendite: 0 }).reihe[20].mieten);
  assert.equal(steuersatz(0, 26.375, 30), 26.375);
  assert.equal(steuersatz(1, 26.375, 30).toFixed(4), "18.4625");
});

test("an der Schwelle liegen beide gleichauf", () => {
  for (const [feld, unten, oben] of [["preis", 1e5, 1e6], ["miete", 300, 4000], ["zins", 0.1, 12], ["wert", -5, 10], ["rendite", 0, 12]]) {
    const x = schwelle(basis, feld, 15, unten, oben);
    assert.ok(Math.abs(vorteil({ ...basis, [feld]: x }, 15)) < 1, feld);
  }
  assert.equal(schwelle(basis, "wert", 15, 5, 10), null);
});

test("erkennt, wenn der Vorsprung wieder verloren geht", () => {
  const r = v => v.map((vorteil, jahr) => ({ jahr, vorteil }));
  assert.deepEqual(vorn(r([-1, 1, 1])), { von: 1, bis: null });
  assert.deepEqual(vorn(r([-1, 1, 1, -1])), { von: 1, bis: 2 });
  assert.equal(vorn(r([-1, -1])), null);
});

test("Rückblick nutzt Preise, Miete und Zins des Kaufjahrs", () => {
  const daten = { jahre: [2020, 2021, 2022, 2023], preise: [null, 2000, null, 3000], mieten: [8, 10, 11, 12], zinsen: [["2021-01", 1], ["2021-02", 2]], mieteBestand: 1 };
  const a = { ...basis, flaeche: 100, quote: 0.25 };
  const r = rueckblick(a, { ...daten, jahr: 2021 });
  assert.deepEqual([r.preis, r.miete, r.zins, r.dauer, Math.round(r.wertHeute), r.eigenkapital], [200000, 1000, 1.5, 2, 300000, 50000]);
  assert.ok(r.vorteil > 0);
  assert.equal(rueckblick(a, { ...daten, jahr: 2020 }), null);
  assert.deepEqual(ohneLuecken([1, null, null, 4]), [1, 2, 3, 4]);
  assert.equal(ohneLuecken([null, 1]), null);
  assert.equal(jahresmittel(daten.zinsen, 2019), null);
});

test("Umkreis nennt jeden Ort einmal, ohne Kreiswerte", () => {
  const ort = { x: 0, y: 0, w: ["p1", 3000, 10] };
  const orte = [ort, { x: 100, y: 0, w: ["g1", 2400, 10] }, { x: 110, y: 0, w: ["g1", 2400, 10] }, { x: 50, y: 0, w: ["k1", 1000, 10] }, { x: 0, y: 50, w: ["p2", 1200, 10] }, { x: 900, y: 0, w: ["p3", 1000, 10] }, { x: 1, y: 1 }];
  assert.deepEqual(umkreis(orte, ort, "w").map(t => [t.ort.w[0], t.abstand, t.faktor]), [["p2", 5, 10], ["g1", 10, 20]]);
});

test("liest deutsche Zahlen", () => {
  assert.equal(zahl("1.234,5"), 1234.5);
  assert.equal(zahl("12,5"), 12.5);
  assert.equal(zahl("200 000"), 200000);
  assert.equal(zahl("1.000"), 1000);
  assert.ok(Number.isNaN(zahl("abc")));
  assert.ok(Number.isNaN(zahl("")));
});

test("Steigerung folgt der Bevölkerungsprognose des Kreises", async () => {
  const daten = async datei => JSON.parse(await readFile(new URL(`../docs/daten/${datei}`, import.meta.url), "utf8"));
  const prognose = await daten("bevoelkerung.json"), { deutschland, orte, staedte } = await daten("orte.json");
  assert.deepEqual(prognose.klassen.map((_, k) => steigerung(2, 1, prognose, k)), [0.8, 1.1, 1.4, 1.7, 2, 2.3, 2.5]);
  assert.equal(steigerung(2, 1, prognose, deutschland.b), 2);
  assert.equal(steigerung(2, 0, prognose, 0), 2);
  // BBSR-Analysen KOMPAKT 13/2024, Seite 12: 120 der 400 Kreise wachsen um mindestens 3 %.
  assert.equal(Object.values(prognose.kreise).filter(k => k > 4).length, 120);
  assert.ok([...orte, ...staedte].every(o => o.b in prognose.klassen));
  // Nach Einwohnern gewichtet bleibt es beim bundesweiten Wert.
  const summe = staedte.reduce((n, s) => n + s.e * steigerung(2, 1, prognose, s.b), 0) / staedte.reduce((n, s) => n + s.e, 0);
  assert.ok(Math.abs(summe - 2) < 0.05, summe);
});
