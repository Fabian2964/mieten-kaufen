import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Allgemeine Prüfungen, gelten für jede Themenseite.
for (const farbe of ["light", "dark"]) {
  test(`ist barrierefrei und zeigt keine Fehler (${farbe})`, async ({ page }) => {
    const fehler = [];
    page.on("console", m => m.type() === "error" && fehler.push(m.text()));
    page.on("pageerror", e => fehler.push(e.message));
    await page.emulateMedia({ colorScheme: farbe, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#quellen li").first()).toBeAttached();
    for (const auf of await page.locator("details > summary").all()) await auf.click();
    // Vor axe prüfen: Testwerkzeuge fügen eigene Stile ein, die die Inhaltsrichtlinie in WebKit meldet.
    expect(fehler).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(" | ")}`)).toEqual([]);
  });

  test(`legt ein Bild ab (${farbe})`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: farbe, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#quellen li").first()).toBeAttached();
    await page.screenshot({ path: `bilder/${info.project.name}-${farbe}.png`, fullPage: true });
  });
}

test("passt auf 320 Pixel Breite", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expect(page.locator("#quellen li").first()).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("sendet nichts nach außen", async ({ page }) => {
  const fremd = [];
  page.on("request", r => new URL(r.url()).origin !== "http://localhost:8123" && fremd.push(r.url()));
  await page.goto("/");
  await expect(page.locator("#quellen li").first()).toBeAttached();
  expect(fremd).toEqual([]);
});

const antwort = page => page.locator("#antwort");

test("zeigt nach der Postleitzahl das Ergebnis für den Ort", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#frage")).toContainText("Deutschland");
  await page.getByLabel("Postleitzahl oder Ort").fill("60322");
  await expect(page.locator("#frage")).toContainText("60322 Frankfurt am Main");
  await expect(antwort(page)).toHaveText(/Kaufen|Mieten|Gleichstand/);
  await expect(page.locator("#urteil")).not.toBeEmpty();
  await expect(page.locator("#damalsliste li")).toHaveCount(4);
  await expect(page.locator("#naheliste li").first()).toBeVisible();
});

test("findet Städte mit Namen und öffnet Links mit Postleitzahl", async ({ page }) => {
  await page.goto("/?plz=80331");
  await expect(page.locator("#frage")).toContainText("80331 München");
  await page.getByLabel("Postleitzahl oder Ort").fill("leipzig");
  await expect(page.locator("#frage")).toContainText("Leipzig");
  await page.getByLabel("Postleitzahl oder Ort").fill("99999");
  await expect(page.locator("#ortinfo")).toContainText("kennen wir nicht");
});

test("eigenes Angebot kippt das Ergebnis und lässt sich zurücksetzen", async ({ page }) => {
  await page.goto("/");
  const preis = page.getByLabel("Kaufpreis €");
  await expect(preis).not.toHaveValue("");
  const vorher = await preis.inputValue();
  await preis.fill("900.000");
  await expect(antwort(page)).toHaveText("Mieten");
  await expect(page.locator("#kipptitel")).toHaveText("Wann Kaufen besser wäre");
  await preis.fill("90.000");
  await expect(antwort(page)).toHaveText("Kaufen");
  await preis.fill("viel");
  await expect(page.locator("#betrag")).toContainText("Kaufpreis als Zahl");
  await expect(preis).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("button", { name: "zurücksetzen" }).click();
  await expect(preis).toHaveValue(vorher);
});

test("Regler gehen mit der Tastatur", async ({ page }) => {
  await page.goto("/");
  const regler = page.getByLabel("So lange bleibe ich");
  await expect(page.locator("#frage")).toContainText("nach 15 Jahren");
  await regler.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#frage")).toContainText("nach 16 Jahren");
  await expect(regler).toHaveAttribute("aria-valuetext", "16 Jahre");
});

test("Steigerung richtet sich nach dem Ort, eigene Werte bleiben", async ({ page }) => {
  await page.goto("/?plz=80331");
  await expect(page.locator("#ortplus")).toContainText("um 2,5 % im Jahr");
  await expect(page.locator("#ortplus")).toContainText("mindestens 9 % wachsen");
  await page.getByLabel("Postleitzahl oder Ort").fill("08280"); // Aue, Erzgebirgskreis
  await expect(page.locator("#ortplus")).toContainText("um 0,8 % im Jahr");
  await expect(page.locator("#wert")).toHaveValue("0.8");
  await expect(page.locator("#mietplus")).toHaveValue("0.8");
  await page.getByText("Alle Annahmen ändern").click();
  await page.getByLabel("Kaufpreise steigen im Jahr um").fill("3");
  await page.getByLabel("Postleitzahl oder Ort").fill("80331");
  await expect(page.locator("#frage")).toContainText("München");
  await expect(page.locator("#wert")).toHaveValue("3");
  await expect(page.locator("#mietplus")).toHaveValue("2.5");
});

test("Geldanlage und Rendite passen zusammen", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#anlageinfo")).toContainText("8,0 %");
  await page.getByRole("radio", { name: "Mischung" }).check();
  await expect(page.locator("#rendite")).toHaveValue("5");
  await page.getByText("Alle Annahmen ändern").click();
  await page.getByLabel("Rendite der Geldanlage").fill("6");
  await expect(page.locator("input[name=anlage]:checked")).toHaveCount(0);
});

test("vergleicht vier Renditen und übernimmt eine davon", async ({ page }) => {
  await page.goto("/?plz=60322");
  const zeilen = page.locator("#renditeliste button");
  await expect(zeilen).toHaveCount(4);
  await expect(page.locator("#renditeliste [aria-pressed=true]")).toContainText("8 %");
  await expect(page.locator("#renditetext")).toContainText("liegt Kaufen vorn, darüber Mieten");
  for (const n of [0, 1, 2, 3]) {
    await zeilen.nth(n).click();
    await expect(zeilen.nth(n)).toBeFocused();
    await expect(zeilen.nth(n)).toHaveAttribute("aria-pressed", "true");
    // Die Zeile nennt dasselbe wie das große Ergebnis.
    const [sieger, betrag] = [await antwort(page).textContent(), await page.locator("#betrag").textContent()];
    await expect(zeilen.nth(n)).toContainText(`${sieger} +${betrag.match(/[\d.]+ €/)[0]}`);
  }
  await expect(page.locator("#rendite")).toHaveValue("10");
});

test("ohne Kaufpreise am Ort bittet die Seite um eine Eingabe", async ({ page }) => {
  await page.goto("/");
  const plz = await page.evaluate(async () => (await (await fetch("daten/orte.json")).json()).orte.find(o => o.w[1] === null).p);
  await page.goto(`/?plz=${plz}`);
  await expect(page.locator("#preisinfo")).toContainText("zu wenige Inserate");
  await page.getByLabel("Kaufpreis €").fill("150.000");
  await expect(antwort(page)).toHaveText(/Kaufen|Mieten|Gleichstand/);
  await expect(page.locator("#damals")).toBeHidden();
});

test("Ergebnis stimmt mit einer getrennten Rechnung überein", async ({ page }) => {
  // 60322 am 24.12.2026 mit geschlossenen Zinsformeln in Python nachgerechnet (8 % Rendite, Vorteil Mieten 210.668 €).
  await page.goto("/?plz=60322");
  for (const [feld, wert] of [["Kaufpreis €", "500.000"], ["Kaltmiete im Monat €", "1.300"], ["Eigenkapital €", "150.000"]]) await page.getByLabel(feld, { exact: true }).fill(wert);
  await page.getByText("Alle Annahmen ändern").click();
  await page.getByLabel("Bauzins").fill("4");
  await page.getByLabel("Kaufpreise steigen im Jahr um").fill("2");
  await page.getByLabel("Mieten steigen im Jahr um").fill("2");
  await page.getByLabel("Instandhaltung und Verwaltung im Monat").fill("160");
  await expect(page.locator("#kaufmonat")).toHaveText("2.185 €");
  await expect(antwort(page)).toHaveText("Mieten");
  await expect(page.locator("#betrag")).toHaveText("bringt 211.000 € mehr Vermögen.");
});

test("Ergebnisleiste am Handy verschwindet auch nach einem Sprung ans Seitenende", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Die Leiste gibt es nur auf schmalen Bildschirmen");
  await page.goto("/");
  await expect(page.locator("#leiste")).toBeVisible();
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await expect(page.locator("#leiste")).toBeHidden();
});
