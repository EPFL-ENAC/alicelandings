// node layers.mjs BASE_URL OUT_DIR
// Each layer of the first three chapters alone, at the start zoom. Pictures of
// the map area only, at 2 device pixels for each CSS pixel. For the OpenLayers
// map (the zoom and layer selectors are the ones of dev).
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 2,
  reducedMotion: "reduce",
});
await context.addInitScript(() => {
  Math.random = () => 0.42;
});
const page = await context.newPage();
page.on(
  "console",
  (m) =>
    m.type() === "error" &&
    !/401/.test(m.text()) &&
    console.log("CONSOLE", m.text().slice(0, 200)),
);
await page.goto(base + "/plhebicite", { waitUntil: "networkidle" });
await page.locator(".cc-dismiss").click();
await page.locator(".v-overlay--active .v-card-actions button").last().click();
const boxes = () =>
  page.locator(".v-treeview .v-checkbox-btn").filter({ visible: true });
const snap = async (name) => {
  await page.waitForLoadState("networkidle").catch(() => {});
  // Wait until the loading bar is gone and two pictures in a row are equal.
  const clip = { x: 330, y: 88, width: 950, height: 570 };
  let last = null,
    same = 0;
  for (let t = 0; t < 40 && same < 2; t++) {
    await page.waitForTimeout(2000);
    const now = await page.screenshot({ clip });
    same = last && now.equals(last) ? same + 1 : 0;
    last = now;
  }
  if (same < 2) console.log("NOT STABLE", name);
  await page.screenshot({ path: `${out}/${name}.png`, clip });
};
await boxes().nth(6).click(); // the start layer (07) off
for (let chapter = 0; chapter < 3; chapter++) {
  if (chapter > 0) {
    await page.locator("h3").nth(chapter).click();
    await page.waitForTimeout(1000);
  }
  const count = await boxes().count();
  console.log("chapter", chapter, "boxes", count);
  for (let i = 0; i < count; i++) {
    const label = (
      await boxes()
        .nth(i)
        .locator("xpath=ancestor::*[contains(@class,'v-list-item')][1]")
        .innerText()
    )
      .trim()
      .slice(0, 30)
      .replace(/[^\w]+/g, "_");
    await boxes().nth(i).click();
    await snap(`c${chapter}-${String(i).padStart(2, "0")}-${label}`);
    await boxes().nth(i).click();
    await page.waitForTimeout(300);
  }
}
await browser.close();
