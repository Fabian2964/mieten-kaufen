// Rechenkern ohne Bezug zur Oberfläche. Prozentwerte pro Jahr, Beträge in Euro.
// Grundgedanke: Mieter und Käufer geben jeden Monat gleich viel aus. Wer weniger fürs Wohnen
// zahlt, legt den Unterschied an. Verglichen wird das Vermögen nach jedem Jahr.
const MONATE = 12;
export const JAHRE = 40;

// a: preis, nebenkosten (%), eigenkapital, zins, tilgung (%), miete (€/Monat), instand (€/Jahr),
//    wert, mietplus, kostenplus (%), rendite (%), steuer (% auf Gewinne der Anlage)
// Statt fester Steigerungen sind auch Reihen möglich: preise[jahr] als Faktor zum Kaufpreis (Rückblick).
export function verlauf(a, jahre = JAHRE) {
  const gesamt = a.preis * (1 + a.nebenkosten / 100);
  const darlehen = Math.max(0, gesamt - a.eigenkapital);
  const rate = (darlehen * (a.zins + a.tilgung)) / 100 / MONATE;
  const i = a.zins / 100 / MONATE, r = Math.pow(1 + a.rendite / 100, 1 / MONATE);
  let schuld = darlehen;
  const mieter = { wert: a.eigenkapital, gezahlt: a.eigenkapital };
  const kaeufer = { wert: Math.max(0, a.eigenkapital - gesamt), gezahlt: Math.max(0, a.eigenkapital - gesamt) };
  const netto = depot => depot.wert - (Math.max(0, depot.wert - depot.gezahlt) * a.steuer) / 100;
  const wertfaktor = jahr => a.preise ? a.preise[jahr] : Math.pow(1 + a.wert / 100, jahr);
  const stand = jahr => {
    const kaufen = a.preis * wertfaktor(jahr) - schuld + netto(kaeufer), mieten = netto(mieter);
    return { jahr, kaufen, mieten, vorteil: kaufen - mieten, schuld, immobilie: a.preis * wertfaktor(jahr) };
  };
  const reihe = [stand(0)];
  let schuldenfrei = darlehen === 0 ? 0 : null;
  for (let jahr = 0; jahr < jahre; jahr++) {
    const miete = a.miete * Math.pow(1 + a.mietplus / 100, jahr);
    const instand = (a.instand * Math.pow(1 + a.kostenplus / 100, jahr)) / MONATE;
    for (let m = 0; m < MONATE; m++) {
      mieter.wert *= r;
      kaeufer.wert *= r;
      const zinsen = schuld * i, zahlung = Math.min(rate, schuld + zinsen);
      schuld = Math.max(0, schuld + zinsen - zahlung);
      const mehr = zahlung + instand - miete;
      const spart = mehr > 0 ? mieter : kaeufer;
      spart.wert += Math.abs(mehr);
      spart.gezahlt += Math.abs(mehr);
      if (schuld < 0.01 && schuldenfrei === null) schuldenfrei = jahr + (m + 1) / MONATE;
    }
    reihe.push(stand(jahr + 1));
  }
  return { reihe, rate, darlehen, gesamt, kaufMonat: rate + a.instand / MONATE, schuldenfrei };
}

// Zeitraum, in dem Kaufen vorn liegt: { von, bis }, bis = null heißt bis zum Ende. null, wenn nie.
// Bei hoher Rendite der Geldanlage kann der Mieter nach vielen Jahren wieder vorbeiziehen.
export function vorn(reihe) {
  const von = reihe.findIndex(r => r.vorteil >= 0);
  if (von < 0) return null;
  const ende = reihe.findLastIndex(r => r.vorteil >= 0);
  return { von: reihe[von].jahr, bis: ende === reihe.length - 1 ? null : reihe[ende].jahr };
}

// Jährliche Steigerung von Preisen und Mieten an einem Ort: bundesweiter Wert plus Bevölkerungswachstum im Kreis.
// prognose: { von, bis, klassen: [[unten, oben], …] } in % über den ganzen Zeitraum. Offene Klassen rechnen wir 3 Punkte über den Rand hinaus.
export function steigerung(basis, wirkung, prognose, klasse) {
  const grenzen = prognose.klassen[klasse];
  if (!grenzen) return basis;
  const [unten, oben] = grenzen;
  const gesamt = unten === null ? oben - 3 : oben === null ? unten + 3 : (unten + oben) / 2;
  const proJahr = (Math.pow(1 + gesamt / 100, 1 / (prognose.bis - prognose.von)) - 1) * 100;
  return Math.round((basis + wirkung * proJahr) * 10) / 10;
}

export const vorteil = (a, jahre) => verlauf(a, jahre).reihe[jahre].vorteil;

// Wert einer Annahme, bei dem Mieten und Kaufen nach n Jahren gleichauf liegen. null, wenn es
// zwischen unten und oben keinen Wechsel gibt.
export function schwelle(a, feld, jahre, unten, oben) {
  const f = x => vorteil(typeof feld === "function" ? feld(a, x) : { ...a, [feld]: x }, jahre);
  let fu = f(unten);
  if (fu * f(oben) > 0) return null;
  for (let n = 0; n < 50; n++) {
    const mitte = (unten + oben) / 2, fm = f(mitte);
    if (fm * fu > 0) { unten = mitte; fu = fm; } else oben = mitte;
  }
  return (unten + oben) / 2;
}

// Jahreswerte mit Lücken: Lücken innerhalb werden linear gefüllt. null, wenn Anfang oder Ende fehlt.
export function ohneLuecken(werte) {
  if (!werte.length || werte[0] == null || werte.at(-1) == null) return null;
  return werte.map((w, n) => {
    if (w != null) return w;
    let v = n, h = n;
    while (werte[v] == null) v--;
    while (werte[h] == null) h++;
    return werte[v] + ((werte[h] - werte[v]) * (n - v)) / (h - v);
  });
}

export const jahresmittel = (zinsen, jahr) => {
  const werte = zinsen.filter(([monat]) => monat.startsWith(String(jahr))).map(([, z]) => z);
  return werte.length ? werte.reduce((s, z) => s + z, 0) / werte.length : null;
};

export const proJahr = (von, bis, jahre) => (Math.pow(bis / von, 1 / jahre) - 1) * 100;

// Kauf im Jahr "jahr" zu damaligen Preisen, Mieten und Zinsen, Ergebnis heute (letztes Jahr der Daten).
// a liefert Eigenkapitalquote, Größe und Annahmen; mieteBestand ist die Steigerung laufender Verträge.
export function rueckblick(a, { jahre, preise, mieten, zinsen, jahr, mieteBestand }) {
  const n = jahre.indexOf(jahr), reihe = n < 0 ? null : ohneLuecken(preise.slice(n));
  const zins = jahresmittel(zinsen, jahr);
  if (!reihe || mieten[n] == null || zins === null || reihe.length < 2) return null;
  const preis = reihe[0] * a.flaeche, dauer = reihe.length - 1;
  const damals = {
    ...a, preis, zins, miete: mieten[n] * a.flaeche, mietplus: mieteBestand, preise: reihe.map(p => p / reihe[0]),
    eigenkapital: preis * a.quote, instand: a.instand / Math.pow(1 + a.kostenplus / 100, dauer),
  };
  const v = verlauf(damals, dauer);
  return { jahr, dauer, zins, preis, miete: damals.miete, eigenkapital: damals.eigenkapital, wertHeute: v.reihe[dauer].immobilie, vorteil: v.reihe[dauer].vorteil };
}

// Orte im Umkreis (km), jeder Ort einmal, sortiert nach Verhältnis von Kaufpreis zu Jahresmiete.
// Nur Orte mit eigenem Wert (Postleitzahl oder Gemeinde), keine Kreisdurchschnitte.
export function umkreis(orte, ort, feld, km = 30) {
  const gesehen = new Set([ort[feld]?.[0]]), aus = [];
  for (const o of orte) {
    const w = o[feld];
    if (!w || w[1] == null || w[0][0] === "k" || gesehen.has(w[0])) continue;
    const abstand = Math.hypot(o.x - ort.x, o.y - ort.y) / 10;
    if (abstand > km) continue;
    gesehen.add(w[0]);
    aus.push({ ort: o, abstand, faktor: w[1] / w[2] / 12 });
  }
  return aus.sort((x, y) => x.faktor - y.faktor);
}

// Steuer auf Gewinne je nach Aktienanteil (0 bis 1): Fonds mit Aktien sind teilweise steuerfrei.
export const steuersatz = (aktien, satz, frei) => satz * (1 - (aktien * frei) / 100);

// Liest deutsche Eingaben: "1.234,5", "1 234", "12,5".
export function zahl(text) {
  const t = text.trim().replace(/\s/g, "");
  if (!/^\d{1,3}(\.\d{3})+(,\d+)?$|^\d+([.,]\d+)?$/.test(t)) return NaN;
  return Number(/^\d{1,3}(\.\d{3})+(,|$)/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(",", "."));
}
