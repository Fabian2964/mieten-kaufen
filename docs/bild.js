// Liniendiagramm: Vermögen von Käufer und Mieter über die Jahre. Ohne Bibliothek, Farben aus style.css.
const NS = "http://www.w3.org/2000/svg";
const el = (name, attribute, text) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attribute)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};

function schritte(min, max) {
  const roh = (max - min) / 4, basis = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 2.5, 5, 10].map(f => f * basis).find(s => s >= roh);
  const aus = [];
  for (let x = Math.ceil(min / schritt) * schritt; x <= max + 1e-6; x += schritt) aus.push(x);
  return aus;
}

const kurz = n => Math.abs(n) >= 1e6 ? `${(n / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 2 })} Mio.` : `${Math.round(n / 1000).toLocaleString("de-DE")} Tsd.`;

export function zeichne(ziel, reihe, jahr, phase, { ablesen, euro }) {
  const breite = Math.max(240, ziel.clientWidth), hoehe = 264, l = 58, r = 12, o = 36, u = 28;
  const letztes = reihe.at(-1).jahr, werte = reihe.flatMap(p => [p.kaufen, p.mieten]);
  const min = Math.min(0, ...werte), max = Math.max(...werte);
  const x = j => l + (j / letztes) * (breite - l - r), y = v => hoehe - u - ((v - min) / (max - min || 1)) * (hoehe - o - u);
  const svg = el("svg", { viewBox: `0 0 ${breite} ${hoehe}`, width: breite, height: hoehe, role: "img", "aria-label": `Vermögen über ${letztes} Jahre. Nach ${jahr} Jahren: Kaufen ${euro(reihe[jahr].kaufen)}, Mieten ${euro(reihe[jahr].mieten)}. Alle Werte stehen in der Tabelle darunter.` });
  svg.append(el("text", { x: 0, y: 12, class: "achse" }, "Euro"));
  for (const s of schritte(min, max)) {
    svg.append(el("line", { x1: l, x2: breite - r, y1: y(s), y2: y(s), class: s === 0 ? "null" : "raster" }));
    svg.append(el("text", { x: l - 6, y: y(s) + 4, class: "achse", "text-anchor": "end" }, s === 0 ? "0" : kurz(s)));
  }
  for (let j = 0; j <= letztes; j += 10) svg.append(el("text", { x: x(j), y: hoehe - 8, class: "achse", "text-anchor": j === letztes ? "end" : j ? "middle" : "start" }, j === 0 ? "heute" : j === letztes ? `${j} Jahre` : j));
  if (phase && phase.von > 0) {
    const p = reihe[phase.von], rechts = x(phase.von) > breite * 0.6;
    svg.append(el("line", { x1: x(phase.von), x2: x(phase.von), y1: o, y2: hoehe - u, class: "marke" }));
    svg.append(el("text", { x: x(phase.von) + (rechts ? 4 : -4), y: o - 8, class: "markentext", "text-anchor": rechts ? "end" : "start" }, `Kaufen vorn ab Jahr ${p.jahr}`));
  }
  for (const art of ["mieten", "kaufen"]) svg.append(el("path", { d: reihe.map((p, n) => `${n ? "L" : "M"}${x(p.jahr).toFixed(1)} ${y(p[art]).toFixed(1)}`).join(""), class: `linie ${art}` }));
  const faden = el("line", { y1: o, y2: hoehe - u, class: "faden" });
  const punkte = ["mieten", "kaufen"].map(art => [art, el("circle", { r: 5, class: `ring ${art}` })]);
  svg.append(faden, ...punkte.map(([, p]) => p));

  const zeige = j => {
    faden.setAttribute("x1", x(j));
    faden.setAttribute("x2", x(j));
    for (const [art, p] of punkte) { p.setAttribute("cx", x(j)); p.setAttribute("cy", y(reihe[j][art])); }
    ablesen.textContent = `${j === 0 ? "Heute, nach dem Kauf" : `Nach ${j} ${j === 1 ? "Jahr" : "Jahren"}`}: Kaufen ${euro(reihe[j].kaufen)}, Mieten ${euro(reihe[j].mieten)}`;
  };
  svg.addEventListener("pointermove", e => {
    const links = svg.getBoundingClientRect().left;
    zeige(Math.min(letztes, Math.max(0, Math.round(((e.clientX - links - l) / (breite - l - r)) * letztes))));
  });
  svg.addEventListener("pointerleave", () => zeige(jahr));
  ziel.replaceChildren(svg);
  zeige(jahr);
}
