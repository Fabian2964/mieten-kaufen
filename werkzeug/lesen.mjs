// Liest die Rohfassungen der Quellen. Bricht mit einem Fehler ab, wenn sich der Aufbau geändert hat.

// Bundesbank, CSV (lang=de): "2026-10;4,03;" ergibt [["2026-10", 4.03], …]
export function liesZinsen(text) {
  const reihe = text.split(/\r?\n/).flatMap(zeile => {
    const t = zeile.match(/^\uFEFF?"?(\d{4}-\d{2})"?;"?(\d+(?:,\d+)?)/);
    return t && t[1] >= "2008-01" ? [[t[1], Number(t[2].replace(",", "."))]] : [];
  });
  if (!reihe.length) throw new Error("Bundesbank: keine Werte gelesen");
  const falsch = reihe.find(([, z]) => !(z > 0.3 && z < 15));
  if (falsch) throw new Error(`Bundesbank: unplausibler Zins ${falsch[1]} (${falsch[0]})`);
  return reihe;
}

// Destatis, HTML-Tabelle Häuserpreisindex: erste Tabelle, je Quartal der Gesamtindex, neuestes zuerst.
export function liesHaeuserpreise(html) {
  const tabelle = html.match(/<table[\s\S]*?<\/table>/)?.[0] ?? "";
  const text = tabelle.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
  const basis = text.match(/(\d{4})\s?=\s?100/)?.[1];
  if (!basis || !/Häuserpreisindex/.test(text)) throw new Error("Destatis: Tabelle nicht erkannt");
  const quartale = { I: 1, II: 2, III: 3, IV: 4 };
  const reihe = [];
  let jahr;
  for (const [, j, q, wert] of text.matchAll(/(?:(\d{4}) )?\b(IV|III|II|I) (\d{2,3},\d)(?= \d{2,3},\d)/g)) {
    jahr = j ?? jahr;
    reihe.push([`${jahr}-${String(quartale[q] * 3).padStart(2, "0")}`, Number(wert.replace(",", "."))]);
  }
  if (reihe.length < 8 || reihe.some(([m, w]) => m.startsWith("undefined") || !(w > 40 && w < 300))) throw new Error("Destatis: Werte nicht erkannt");
  return { basis: Number(basis), reihe: reihe.reverse() };
}
