import { standText, ueberfaellig, zuAlt } from "./aktuell.js";
import { zeichne } from "./bild.js";
import { jahresmittel, ohneLuecken, proJahr, rueckblick, schwelle, steigerung, steuersatz, umkreis, verlauf, vorn, vorteil, zahl } from "./rechnen.js";

const $ = id => document.getElementById(id);
const nf = (n, stellen = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
const euro = n => `${nf(Math.round(n))} €`;
const rund = n => euro(Math.abs(n) >= 10000 ? Math.round(n / 1000) * 1000 : Math.round(n / 100) * 100);
const prozent = (n, stellen = 1) => `${nf(n, stellen)} %`;
const jahreText = n => `${n} ${n === 1 ? "Jahr" : "Jahre"}`;
const jahrenText = n => `${n} ${n === 1 ? "Jahr" : "Jahren"}`;
const neu = (name, eigenschaften = {}, ...kinder) => {
  const e = Object.assign(document.createElement(name), eigenschaften);
  e.append(...kinder);
  return e;
};
const wahl = name => document.querySelector(`input[name=${name}]:checked`)?.value;
const REGLER = ["jahre", "rendite", "zins", "tilgung", "wert", "mietplus"];
const FELDER = ["flaeche", "preis", "miete", "eigenkapital", "instand"];
const RENDITEN = [4, 6, 8, 10]; // Vergleich unter dem Ergebnis
const EIGENANTEIL = 0.2; // Anteil am Kaufpreis zusätzlich zu den Nebenkosten

let daten, ort, verlaeufe, abfrage = 0;
const selbst = new Set(); // Felder, die der Leser selbst geändert hat

async function lade(datei) {
  const antwort = await fetch(`daten/${datei}`);
  if (!antwort.ok) throw new Error(`${datei}: HTTP ${antwort.status}`);
  return antwort.json();
}

const w = name => daten.werte.werte[name].wert;
const anteilAktien = rendite => Math.min(1, Math.max(0, (rendite - w("tagesgeld")) / (w("aktien") - w("tagesgeld"))));

function nebenkosten(land, makler = $("makler").checked) {
  const satz = name => {
    const s = w(name);
    return s[land] ?? Object.values(s).reduce((a, b) => a + b, 0) / Object.keys(s).length;
  };
  return satz("grunderwerbsteuer") + w("notar") + (makler ? satz("makler") : 0);
}

const plusProJahr = o => steigerung(w("steigerung"), w("wirkungBevoelkerung"), daten.bevoelkerung, o.b);

function prognoseText({ b }) {
  const [unten, oben] = daten.bevoelkerung.klassen[b], spanne = (a, c) => `um ${a} bis ${c} %`;
  if (unten === null) return `um mehr als ${-oben} % schrumpfen`;
  if (oben === null) return `um mindestens ${unten} % wachsen`;
  return unten >= 0 ? `${spanne(unten, oben)} wachsen` : oben <= 0 ? `${spanne(-oben, -unten)} schrumpfen` : "etwa gleich bleiben";
}

// Trägt örtliche Werte ein, wo der Leser nichts Eigenes eingegeben hat.
function fuelleVor() {
  const art = wahl("art"), [, preisM2, mieteM2] = ort[art] ?? [null, null, null];
  const flaeche = zahl($("flaeche").value);
  const setze = (id, wert) => { if (!selbst.has(id)) $(id).value = Number.isFinite(wert) ? nf(wert) : ""; };
  setze("preis", preisM2 ? Math.round((preisM2 * flaeche) / 1000) * 1000 : NaN);
  setze("miete", mieteM2 ? Math.round((mieteM2 * flaeche) / 10) * 10 : NaN);
  setze("instand", (w("instandhaltung") * flaeche + (art === "w" ? w("verwaltungWohnung") : 0)) / 12);
  for (const id of ["wert", "mietplus"]) if (!selbst.has(id)) $(id).value = plusProJahr(ort);
  const preis = zahl($("preis").value);
  setze("eigenkapital", Math.round((preis * (EIGENANTEIL + nebenkosten(ort.l) / 100)) / 1000) * 1000);
}

function lies() {
  const a = {};
  for (const id of FELDER) a[id] = zahl($(id).value);
  for (const id of REGLER) a[id] = Number($(id).value);
  a.instand *= 12;
  a.nebenkosten = nebenkosten(ort.l);
  a.kostenplus = w("steigerung");
  a.steuer = steuersatz(anteilAktien(a.rendite), w("abgeltungsteuer"), w("teilfreistellungAktien"));
  return a;
}

const gebiet = () => {
  const stufe = ort[wahl("art")]?.[0][0];
  return { p: `die Postleitzahl ${ort.p}`, g: ort.o, k: `den Kreis, zu dem ${ort.o} gehört`, d: "ganz Deutschland" }[stufe];
};

function zeigeHinweise(a) {
  const [, preisM2, mieteM2] = ort[wahl("art")] ?? [];
  const jahr = daten.orte.jahr;
  $("preisinfo").textContent = !mieteM2 ? "Für diesen Ort haben wir keine Preise. Bitte tragen Sie Kaufpreis und Miete selbst ein."
    : !preisM2 ? `Für den Kaufpreis gab es hier ${jahr} zu wenige Inserate. Bitte tragen Sie ihn selbst ein.`
    : `Durchschnitt ${jahr} für ${gebiet()}: ${euro(preisM2)} Kaufpreis und ${nf(mieteM2, 2)} € Kaltmiete je m². ${wahl("art") === "h" ? "Die Miete gilt für Wohnungen. " : ""}Haben Sie ein Angebot? Dann tragen Sie es ein.`;
  $("ekinfo").textContent = a.preis > 0 ? `Vom Eigenkapital gehen ${rund((a.preis * a.nebenkosten) / 100)} für Nebenkosten weg (${prozent(a.nebenkosten)}).` : "";
  $("nkinfo").textContent = `Nebenkosten ${prozent(a.nebenkosten)}: Grunderwerbsteuer, Notar und Grundbuch${$("makler").checked ? ", Makler" : ""}.`;
  $("anlageinfo").textContent = `Wir rechnen mit ${prozent(a.rendite)} Rendite im Jahr vor Steuern.`;
  $("ortplus").textContent = selbst.has("wert") || selbst.has("mietplus") ? "Für Preise und Mieten gelten Ihre eigenen Werte unter „Alle Annahmen ändern“."
    : ort.b === undefined ? `Preise und Mieten steigen in der Rechnung um ${prozent(a.wert)} im Jahr. Mit Ihrem Ort passen wir das an.`
    : `Preise und Mieten steigen in der Rechnung um ${prozent(a.wert)} im Jahr. Die Bevölkerung im Kreis soll bis ${daten.bevoelkerung.bis} ${prognoseText(ort)}.`;
  const [monat, zins] = daten.zinsen.at(-1);
  $("zinsinfo").textContent = `Durchschnitt im ${standText(monat)}: ${prozent(zins, 2)} (Bundesbank).`;
  for (const id of REGLER) $(`${id}-wert`).textContent = id === "jahre" ? jahreText(a.jahre) : prozent(a[id], id === "zins" ? 2 : 1);
  for (const id of REGLER) $(id).setAttribute("aria-valuetext", $(`${id}-wert`).textContent);
}

function zeigeErgebnis(a, v) {
  const punkt = v.reihe[a.jahre], kaufen = punkt.vorteil >= 0, phase = vorn(v.reihe);
  $("frage").textContent = `${ort.p ? `${ort.p} ${ort.o}` : ort.o}, nach ${jahrenText(a.jahre)}`;
  $("antwort").textContent = Math.abs(punkt.vorteil) < 1000 ? "Gleichstand" : kaufen ? "Kaufen" : "Mieten";
  $("antwort").className = `gross ${kaufen ? "kaufen" : "mieten"}`;
  $("betrag").textContent = Math.abs(punkt.vorteil) < 1000 ? "Beides bringt etwa gleich viel." : `bringt ${rund(Math.abs(punkt.vorteil))} mehr Vermögen.`;
  $("urteil").textContent = !phase ? "Kaufen holt den Vorsprung auch in 40 Jahren nicht auf."
    : phase.bis !== null ? `Kaufen liegt nur vorn, wenn Sie ${phase.von === phase.bis ? `etwa ${phase.von}` : `zwischen ${phase.von} und ${phase.bis}`} Jahre bleiben.`
    : phase.von <= 1 ? "Kaufen lohnt sich hier schon nach kurzer Zeit."
    : `Kaufen lohnt sich, wenn Sie mindestens ${phase.von} Jahre bleiben.`;
  $("leiste").textContent = `${$("antwort").textContent}${Math.abs(punkt.vorteil) < 1000 ? "" : `: ${rund(Math.abs(punkt.vorteil))} mehr`} nach ${jahrenText(a.jahre)}`;
  $("kaufmonat").textContent = euro(v.kaufMonat);
  $("mietmonat").textContent = euro(a.miete);
  zeichne($("bild"), v.reihe, a.jahre, phase, { ablesen: $("ablesen"), euro: rund });
  $("tabelle").replaceChildren(...v.reihe.slice(1).map(r => neu("tr", {},
    neu("th", { scope: "row", textContent: r.jahr }), ...[r.kaufen, r.mieten, r.schuld].map(n => neu("td", { textContent: rund(n) })))));
}

const mitRendite = (a, rendite) => ({ ...a, rendite, steuer: steuersatz(anteilAktien(rendite), w("abgeltungsteuer"), w("teilfreistellungAktien")) });

// Dasselbe Ergebnis bei vier Renditen. Die Knöpfe entstehen einmal, damit der Fokus beim Antippen bleibt.
function baueRenditen() {
  $("renditeliste").replaceChildren(...RENDITEN.map(rendite => {
    const knopf = neu("button", { type: "button", value: rendite }, neu("b", { textContent: `${rendite} %` }),
      neu("span", { className: "balken", ariaHidden: "true" }, neu("i")), neu("span", { className: "wert" }));
    knopf.addEventListener("click", () => {
      $("rendite").value = rendite;
      $("rendite").dispatchEvent(new Event("input", { bubbles: true }));
    });
    return neu("li", {}, knopf);
  }));
}

function zeigeRenditen(a) {
  const werte = RENDITEN.map(r => vorteil(mitRendite(a, r), a.jahre)), groesster = Math.max(...werte.map(Math.abs));
  for (const [n, knopf] of [...$("renditeliste").querySelectorAll("button")].entries()) {
    const x = werte[n], gleich = Math.abs(x) < 1000;
    knopf.setAttribute("aria-pressed", String(a.rendite === RENDITEN[n]));
    knopf.querySelector(".wert").replaceChildren(gleich ? "Gleichstand" : x > 0 ? "Kaufen " : "Mieten ", ...(gleich ? [] : [neu("strong", { textContent: `+${rund(Math.abs(x))}` })]));
    const balken = knopf.querySelector("i");
    balken.className = x > 0 ? "kaufen" : "mieten";
    balken.style.width = `${(Math.abs(x) / groesster) * 50}%`;
  }
  const grenze = schwelle(a, mitRendite, a.jahre, 0, 12), unten = vorteil(mitRendite(a, 0), a.jahre) > 0;
  $("renditetext").textContent = grenze === null ? `Bei jeder Rendite bis 12 % liegt ${unten ? "Kaufen" : "Mieten"} vorn.`
    : `Bis etwa ${prozent(grenze)} im Jahr liegt ${unten ? "Kaufen" : "Mieten"} vorn, darüber ${unten ? "Mieten" : "Kaufen"}.`;
  $("renditeinfo").textContent = `Mehr Vermögen nach ${jahrenText(a.jahre)}, je nachdem, was die Geldanlage des Mieters im Jahr bringt. Tippen Sie auf eine Zeile, um damit zu rechnen.`;
}

// Was sich ändern müsste, damit das Ergebnis kippt. Jede Zeile ändert nur eine Annahme.
function zeigeKipp(a, v) {
  const kaufen = v.reihe[a.jahre].vorteil >= 0;
  $("kipptitel").textContent = kaufen ? "Wann Mieten besser wäre" : "Wann Kaufen besser wäre";
  const zeile = (name, feld, unten, oben, text) => {
    const x = schwelle(a, feld, a.jahre, unten, oben);
    return x === null ? [] : [neu("li", {}, neu("span", { textContent: name }), neu("strong", { textContent: text(x) }))];
  };
  const richtung = (x, jetzt) => x > jetzt ? "über" : "unter";
  const zeilen = [
    ...zeile("Kaufpreis", "preis", a.preis * 0.3, a.preis * 3, x => `${richtung(x, a.preis)} ${rund(x)}`),
    ...zeile("Kaltmiete", "miete", a.miete * 0.3, a.miete * 3, x => `${richtung(x, a.miete)} ${euro(Math.round(x / 10) * 10)}`),
    ...zeile("Bauzins", "zins", 0.1, 12, x => `${richtung(x, a.zins)} ${prozent(x)}`),
    ...zeile("Preisanstieg im Jahr", "wert", -5, 10, x => `${richtung(x, a.wert)} ${prozent(x)}`),
    ...zeile("Rendite der Geldanlage", mitRendite, 0, 12, x => `${richtung(x, a.rendite)} ${prozent(x)}`),
  ];
  $("kippliste").replaceChildren(...zeilen);
  $("kippinfo").textContent = zeilen.length ? `Schon eine dieser Änderungen reicht aus, wenn Sie ${jahreText(a.jahre)} bleiben.` : "Das Ergebnis ist eindeutig. Keine einzelne Annahme dreht es um.";
}

function ortsreihen() {
  const art = wahl("art") === "h" ? "kh" : "kw", r = verlaeufe?.reihen[ort[wahl("art")]?.[0]];
  return r?.[art] && r.mr ? { jahre: verlaeufe.jahre, preise: r[art], mieten: r.mr } : null;
}

function zeigeDamals(a) {
  const r = ortsreihen();
  const rechne = jahr => rueckblick({ ...a, quote: a.eigenkapital / a.preis }, { ...r, zinsen: daten.zinsen, jahr, mieteBestand: w("mieteBestand") });
  const moeglich = r && a.preis > 0 ? r.jahre.slice(0, -3).filter(j => rechne(j)) : [];
  $("damals").hidden = !moeglich.length;
  $("wertinfo").textContent = $("mietinfo").textContent = "";
  if (!moeglich.length) return;

  const auswahl = $("damalsjahr"), alt = Number(auswahl.value), standard = r.jahre.at(-1) - 10;
  const jahr = moeglich.includes(alt) ? alt : moeglich.includes(standard) ? standard : moeglich.at(-1);
  auswahl.replaceChildren(...moeglich.map(j => neu("option", { value: j, textContent: j, selected: j === jahr })));
  const e = rechne(jahr), ende = r.jahre.at(-1), kaufen = e.vorteil >= 0;
  $("damalstext").replaceChildren("Bis ", String(ende), " brachte ", neu("strong", { textContent: `${kaufen ? "Kaufen" : "Mieten"} ${rund(Math.abs(e.vorteil))} mehr` }), ".");
  $("damalsliste").replaceChildren(...[
    ["Kaufpreis damals", rund(e.preis)],
    [`Wert ${ende}`, rund(e.wertHeute)],
    ["Kaltmiete damals", euro(Math.round(e.miete / 10) * 10)],
    ["Bauzins damals", prozent(e.zins)],
  ].map(([name, text]) => neu("li", {}, neu("span", { textContent: name }), neu("strong", { textContent: text }))));
  $("damalsinfo").textContent = `Gleiche Wohnfläche und gleicher Anteil Eigenkapital, Preise für ${gebiet()}.`;

  const entwicklung = (id, werte, was) => {
    const start = werte.findIndex(x => x != null), n = werte.length - 1 - start;
    if (n >= 5 && ohneLuecken(werte.slice(start))) $(id).textContent = `${was} hier seit ${r.jahre[start]}: ${prozent(proJahr(werte[start], werte.at(-1), n))} im Jahr.`;
  };
  entwicklung("wertinfo", r.preise, "Kaufpreise");
  entwicklung("mietinfo", r.mieten, "Neue Mieten");
}

function zeigeNaehe(a) {
  const art = wahl("art"), hier = ort[art];
  const eigener = hier?.[1] ? hier[1] / hier[2] / 12 : Infinity;
  const treffer = ort.p && hier ? umkreis(daten.orte.orte, ort, art).filter(t => t.faktor < eigener).slice(0, 5) : [];
  $("nahe").hidden = !treffer.length;
  $("naheinfo").textContent = Number.isFinite(eigener)
    ? `Kaufpreis gemessen an der Miete, bis 30 km entfernt. Bei Ihnen kostet Kaufen so viel wie ${nf(eigener)} Jahre Miete.`
    : "Kaufpreis gemessen an der Miete, bis 30 km entfernt.";
  $("naheliste").replaceChildren(...treffer.map(t => {
    const [stufe, preisM2, mieteM2] = t.ort[art], preis = preisM2 * a.flaeche, nk = nebenkosten(t.ort.l);
    const plus = plusProJahr(t.ort);
    const v = verlauf({ ...a, wert: selbst.has("wert") ? a.wert : plus, mietplus: selbst.has("mietplus") ? a.mietplus : plus, preis, miete: mieteM2 * a.flaeche, nebenkosten: nk, eigenkapital: preis * (EIGENANTEIL + nk / 100) });
    const phase = vorn(v.reihe);
    const text = !phase ? "Mieten bleibt vorn" : phase.von <= 1 ? "Kaufen lohnt sich sofort" : `Kaufen vorn ab Jahr ${phase.von}`;
    const knopf = neu("button", { type: "button" },
      neu("span", {}, neu("b", { textContent: stufe[0] === "p" ? `${t.ort.p} ${t.ort.o}` : t.ort.o }), neu("small", { textContent: `${nf(t.abstand)} km, ${text}` })),
      neu("strong", { textContent: `${nf(t.faktor)} Jahre` }));
    knopf.addEventListener("click", () => {
      $("ort").value = t.ort.p;
      waehleOrt(t.ort);
      $("ort").focus();
    });
    return neu("li", {}, knopf);
  }));
}

function zeige() {
  if (!ort) return;
  fuelleVor();
  const a = lies();
  zeigeHinweise(a);
  for (const id of FELDER) $(id).toggleAttribute("aria-invalid", false);
  const fehler = FELDER.filter(id => !Number.isFinite(a[id]) || (["flaeche", "preis", "miete"].includes(id) && !(a[id] > 0)));
  for (const id of fehler) $(id).setAttribute("aria-invalid", "true");
  const gueltig = !fehler.length;
  for (const id of ["renditen", "verlauf", "kipp", "damals", "nahe"]) $(id).hidden = !gueltig;
  $("zurueck").hidden = !selbst.size;
  if (!gueltig) {
    const namen = { flaeche: "die Wohnfläche", preis: "den Kaufpreis", miete: "die Kaltmiete", eigenkapital: "das Eigenkapital", instand: "die Instandhaltung" };
    $("leiste").textContent = "Angabe fehlt";
    $("frage").textContent = ort.p ? `${ort.p} ${ort.o}` : ort.o;
    $("antwort").textContent = "–";
    $("antwort").className = "gross";
    $("betrag").textContent = `Bitte tragen Sie ${namen[fehler[0]]} als Zahl ein.`;
    $("urteil").textContent = "";
    $("kaufmonat").textContent = $("mietmonat").textContent = "–";
    return;
  }
  const v = verlauf(a);
  zeigeErgebnis(a, v);
  zeigeRenditen(a);
  zeigeKipp(a, v);
  zeigeDamals(a);
  zeigeNaehe(a);
}

async function waehleOrt(neuerOrt) {
  ort = neuerOrt;
  for (const id of ["preis", "miete", "eigenkapital"]) selbst.delete(id);
  $("ortinfo").textContent = ort.l === "de" ? "Noch kein Ort gewählt. Sie sehen den Durchschnitt für Deutschland." : ort.p ? `${ort.p} ${ort.o}` : `${ort.o}, gesamte Gemeinde. Genauer wird es mit Postleitzahl.`;
  const nr = ++abfrage;
  verlaeufe = null;
  zeige();
  try {
    const geladen = await lade(`verlauf/${ort.l}.json`);
    if (nr !== abfrage) return;
    verlaeufe = geladen;
    zeige();
  } catch (fehler) {
    console.error(fehler); // Der Rückblick fehlt dann, der Vergleich bleibt nutzbar.
  }
}

const klein = t => t.toLocaleLowerCase("de").trim();

// Städte und Gemeinden mit gleichem Namen erhalten einen Zusatz mit ihrer Postleitzahl.
function baueNamen(d) {
  const nachName = Map.groupBy(d.staedte, s => s.o), plz = new Map();
  for (const o of d.orte) if (!plz.has(`${o.l}|${o.o}`)) plz.set(`${o.l}|${o.o}`, o);
  const namen = new Map();
  for (const s of d.staedte) {
    const p = plz.get(`${s.l}|${s.o}`);
    const eintrag = { ...s, x: p?.x, y: p?.y };
    const doppelt = nachName.get(s.o).length > 1;
    namen.set(klein(doppelt && p ? `${s.o} (${p.p})` : s.o), { name: doppelt && p ? `${s.o} (${p.p})` : s.o, ort: eintrag });
  }
  return namen;
}

function sucheOrt() {
  const text = $("ort").value.trim(), nummer = text.match(/^\d{5}/)?.[0];
  if (!text) return waehleOrt(daten.orte.deutschland);
  const treffer = nummer ? daten.plz.get(nummer) : daten.namen.get(klein(text))?.ort;
  if (treffer) {
    if (treffer !== ort) waehleOrt(treffer);
    $("vorschlaege").replaceChildren();
    return;
  }
  const gesucht = klein(text);
  const passend = /^\d/.test(text) ? daten.orte.orte.filter(o => o.p.startsWith(text)).map(o => `${o.p} ${o.o}`)
    : [...daten.namen.values()].filter(n => klein(n.name).startsWith(gesucht)).sort((a, b) => b.ort.e - a.ort.e).map(n => n.name);
  $("vorschlaege").replaceChildren(...passend.slice(0, 8).map(value => neu("option", { value })));
  if (nummer || !passend.length) $("ortinfo").textContent = "Diesen Ort kennen wir nicht. Bitte prüfen Sie die Eingabe oder nutzen Sie die Postleitzahl.";
  else if (!/^\d/.test(text) && text.length > 2) $("ortinfo").textContent = `Meinen Sie ${passend.slice(0, 3).join(", ")}?`;
}

function setzeStandard() {
  selbst.clear();
  $("form").reset();
  $("rendite").value = w("aktien");
  $("zins").value = daten.zinsen.at(-1)[1];
}

function zeigeQuellen() {
  $("quellen").replaceChildren(...daten.quellen.map(q => neu("li", {}, neu("a", { textContent: q.name, href: q.url, rel: "noopener" }), ` Stand ${standText(q.stand)}. Lizenz: ${q.lizenz.name}.`)));
  $("warnung").hidden = !(daten.quellen.some(q => q.rolle === "Hauptdaten" && zuAlt(q)) || ueberfaellig(daten.werte.pruefenBis));
  // Die Ortswerte reichen nur bis zum letzten vollen Jahr. Der Index zeigt, was seither geschah.
  const imJahr = jahresmittel(daten.haeuser, daten.orte.jahr), [monat, index] = daten.haeuser.at(-1);
  if (imJahr && monat > `${daten.orte.jahr}-12`) {
    const plus = (index / imJahr - 1) * 100;
    $("quellen").before(neu("p", {}, neu("b", { textContent: "Seither." }), ` Bundesweit lagen die Preise für Häuser und Wohnungen im Quartal bis ${standText(monat)} ${prozent(Math.abs(plus))} ${plus < 0 ? "unter" : "über"} dem Schnitt von ${daten.orte.jahr} (Statistisches Bundesamt).`));
  }
}

$("form").addEventListener("submit", e => e.preventDefault());
$("form").addEventListener("input", e => {
  if (!daten) return;
  const { id, name, value } = e.target;
  if (id === "ort") return sucheOrt();
  if (name === "anlage") $("rendite").value = w("tagesgeld") + Number(value) * (w("aktien") - w("tagesgeld"));
  if (id === "rendite") for (const r of document.querySelectorAll("input[name=anlage]")) r.checked = Math.abs(anteilAktien(Number(value)) - r.value) < 0.001 && value >= w("tagesgeld") && value <= w("aktien");
  if (name === "art") for (const f of ["preis", "miete", "eigenkapital", "instand"]) selbst.delete(f);
  if (name === "art" && !selbst.has("flaeche")) $("flaeche").value = value === "h" ? "130" : "80";
  if (id) {
    if (FELDER.includes(id) && value.trim() === "" && id !== "flaeche") selbst.delete(id); else selbst.add(id);
  } else if (name === "anlage") selbst.add("rendite");
  // Ein leeres Feld füllt sich erst beim Verlassen wieder, sonst stört es beim Tippen.
  if (FELDER.includes(id) && value.trim() === "") selbst.add(id);
  zeige();
});
$("form").addEventListener("change", e => {
  if (daten && FELDER.includes(e.target.id) && e.target.value.trim() === "") { selbst.delete(e.target.id); zeige(); }
});
$("damalsjahr").addEventListener("change", () => zeigeDamals(lies()));
$("zurueck").addEventListener("click", () => {
  const text = $("ort").value;
  setzeStandard();
  $("ort").value = text;
  zeige();
  $("ort").focus();
});

try {
  const [orte, zinsen, haeuser, werte, quellen, bevoelkerung] = await Promise.all(["orte.json", "zinsen.json", "haeuserpreise.json", "werte.json", "quellen.json", "bevoelkerung.json"].map(lade));
  daten = { orte, zinsen, haeuser, werte, quellen, bevoelkerung, plz: new Map(orte.orte.map(o => [o.p, o])), namen: baueNamen(orte) };
  zeigeQuellen();
  baueRenditen();
  setzeStandard();
  // Verlinkbar aus Artikeln: ?plz=60322
  const plz = new URLSearchParams(location.search).get("plz");
  if (daten.plz.has(plz)) $("ort").value = plz;
  await waehleOrt(daten.plz.get(plz) ?? orte.deutschland);
  let breite = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== breite) { breite = innerWidth; zeige(); } });
} catch (fehler) {
  console.error(fehler);
  $("betrag").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// Am Handy steht das Ergebnis unter den Eingaben. Bis es zu sehen ist, zeigt es eine Leiste am unteren Rand.
if (parent === window) {
  // Der große obere Rand zählt auch ein schon überscrolltes Ergebnis als gesehen, selbst nach einem Sprung.
  new IntersectionObserver(eintraege => { $("leiste").hidden = eintraege.at(-1).isIntersecting; }, { rootMargin: "100000px 0px 0px 0px" }).observe($("haupt"));
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window) {
  new ResizeObserver(() => parent.postMessage({ typ: "mieten-kaufen:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(document.body);
}
