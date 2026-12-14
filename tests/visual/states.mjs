// node states.mjs BASE_URL OUT_DIR
// One picture for each page state. The same script works on production
// (Leaflet) and on dev (OpenLayers), so the two folders can be compared.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
async function open(path, width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  await context.addInitScript(() => {
    Math.random = () => 0.42;
  });
  const page = await context.newPage();
  await page.goto(base + path, { waitUntil: "networkidle" });
  return page;
}
async function snap(page, name) {
  await page.waitForLoadState("networkidle").catch(() => {});
  let last = null,
    same = 0;
  for (let t = 0; t < 40 && same < 2; t++) {
    await page.waitForTimeout(2000);
    const now = await page.screenshot();
    same = last && now.equals(last) ? same + 1 : 0;
    last = now;
  }
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("shot", name, same < 2 ? "NOT STABLE" : "");
}
const step = async (name, fn) => {
  try {
    await fn();
  } catch (e) {
    console.log("SKIP", name, String(e).split("\n")[0].slice(0, 120));
  }
};
let page = await open("/plhebicite", 1280, 800);
const boxes = () =>
  page.locator(".v-treeview .v-checkbox-btn").filter({ visible: true });
const zoom = async (dir, n) => {
  for (let i = 0; i < n; i++) {
    await page.locator(`.leaflet-control-zoom-${dir}, .ol-zoom-${dir}`).click();
    await page.waitForTimeout(700);
  }
};
const chapter = async (title) => {
  await page.locator(".v-list-item-title", { hasText: title }).first().click();
  await page.waitForTimeout(1200);
};
const bottom = (label) =>
  page
    .locator("button", { hasText: new RegExp(`^\\s*${label}\\s*$`, "i") })
    .filter({ visible: true })
    .first();
const closeDialog = async () => {
  await page.locator(".v-overlay--active button").last().click();
  await page.waitForTimeout(600);
};

await snap(page, "01-welcome");
await page.locator(".cc-dismiss").click();
await closeDialog();
await snap(page, "02-start-interview-07");
await step("zoom", async () => {
  await zoom("in", 4);
  await snap(page, "03-start-largest-zoom");
  await zoom("out", 6);
  await snap(page, "04-start-smallest-zoom");
  await zoom("in", 2);
});
await step("three", async () => {
  await boxes().nth(5).click();
  await page.waitForTimeout(8000);
  await boxes().nth(7).click();
  await snap(page, "05-interviews-06-07-08");
  await boxes().nth(5).click();
  await boxes().nth(7).click();
  await boxes().nth(6).click();
});
await step("one", async () => {
  await boxes().nth(2).click();
  await snap(page, "06-interview-03-alone");
  await boxes().nth(2).click();
});
await step("atlas", async () => {
  await chapter("Atlas des paysages");
  for (const i of [0, 4, 8]) {
    await boxes().nth(i).click();
    await snap(page, `07-atlas-layer-${i + 1}`);
    await boxes().nth(i).click();
    await page.waitForTimeout(400);
  }
});
await step("contexts", async () => {
  await chapter("Contextes et fonds");
  const n = await boxes().count();
  for (let i = 0; i < n; i++) {
    await boxes().nth(i).click();
    await snap(page, `08-context-layer-${i + 1}`);
    await boxes().nth(i).click();
    await page.waitForTimeout(400);
  }
});
for (const [n, label] of [
  ["09", "INFOS"],
  ["10", "TUTORIEL"],
  ["11", "A PROPOS"],
])
  await step(label, async () => {
    await bottom(label).click();
    await snap(page, `${n}-dialog-${label.toLowerCase().replace(" ", "-")}`);
    await closeDialog();
  });
await step("participative", async () => {
  await chapter("Cartographie participative");
  await boxes().nth(0).click();
  await snap(page, "12-participative-district-1");
});
await page.context().close();

page = await open("/about", 1280, 800);
await snap(page, "13-about-page");
await page.context().close();

page = await open("/plhebicite", 360, 740);
await snap(page, "14-phone-welcome");
await step("phone", async () => {
  await page.locator(".cc-dismiss").click();
  await page.locator(".v-overlay--active button").last().click();
  await snap(page, "15-phone-map");
});
await browser.close();
