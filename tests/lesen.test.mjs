import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { liesHaeuserpreise, liesZinsen } from "../werkzeug/lesen.mjs";

test("liest Zinsen der Bundesbank und meldet Unplausibles", () => {
  assert.deepEqual(liesZinsen('"";Titel\nEinheit;%\n2007-12;5,03;\n2026-09;3,91;\r\n2026-10;4,03;vorläufig\n'), [["2026-09", 3.91], ["2026-10", 4.03]]);
  assert.throws(() => liesZinsen("<html>Wartung</html>"), /keine Werte/);
  assert.throws(() => liesZinsen("2026-10;403;"), /unplausibler Zins 403/);
});

test("liest den Häuserpreisindex aus der Tabelle", () => {
  const zeilen = [["2026", "II", "100,5"], ["", "I", "100,3"], ...[2025, 2024].flatMap(j => ["IV", "III", "II", "I"].map((q, n) => [n ? "" : j, q, "99,0"]))];
  const html = `<table><tr><th>Häuserpreisindex 2025=100</th></tr>${zeilen.map(z => `<tr>${[...z, "90,1", "80,2"].map(c => `<td>${c}</td>`).join("")}</tr>`).join("\n")}</table>`;
  const { basis, reihe } = liesHaeuserpreise(html);
  assert.equal(basis, 2025);
  assert.deepEqual(reihe.at(-1), ["2026-06", 100.5]);
  assert.deepEqual(reihe[0], ["2024-03", 99]);
  assert.equal(reihe.length, 10);
  assert.throws(() => liesHaeuserpreise("<table></table>"), /nicht erkannt/);
});

test("Ortsdaten sind vollständig und verknüpft", () => {
  const lies = n => JSON.parse(readFileSync(new URL(`../docs/daten/${n}`, import.meta.url), "utf8"));
  const orte = lies("orte.json"), werte = lies("werte.json").werte;
  assert.ok(orte.orte.length > 8000);
  const laender = new Map();
  for (const o of [orte.deutschland, ...orte.orte, ...orte.staedte]) for (const [art, reihe] of [["w", "kw"], ["h", "kh"]]) {
    if (!o[art]) continue;
    const [ref, kauf, miete] = o[art];
    assert.ok(miete >= 3 && miete <= 45, `${o.p} Miete ${miete}`);
    if (kauf === null) continue;
    if (!laender.has(o.l)) laender.set(o.l, lies(`verlauf/${o.l}.json`));
    const r = laender.get(o.l).reihen[ref];
    assert.equal(r[reihe].at(-1), kauf);
    assert.equal(r.mr.at(-1), miete);
  }
  assert.equal(laender.size, 17);
  for (const land of laender.keys()) if (land !== "de") assert.ok(werte.grunderwerbsteuer.wert[land] && werte.makler.wert[land], land);
});
