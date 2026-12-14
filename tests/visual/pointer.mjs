// node pointer.mjs BASE_URL
// Prints the popups seen on a fixed pointer path, and the number of canvas
// reads under a burst of pointer events (8 for each frame). Compare the
// output of two builds.
import { chromium } from "playwright-core";
const base = process.argv[2];
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
});
await context.addInitScript(() => {
  Math.random = () => 0.42;
  window.__gid = 0;
  const orig = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function (...a) {
    window.__gid++;
    return orig.apply(this, a);
  };
});
const page = await context.newPage();
await page.goto(base + "/plhebicite", { waitUntil: "networkidle" });
await page.locator(".cc-dismiss").click();
await page.locator(".v-overlay--active .v-card-actions button").last().click();
await page.waitForTimeout(3000);
const seen = new Set();
for (let i = 0; i < 400; i++) {
  await page.mouse.move(360 + ((i * 37) % 880), 110 + ((i * 23) % 520));
  await page.waitForTimeout(40);
  const html = await page.evaluate(() => {
    const p = document.querySelector(".ol-popup");
    return p && p.offsetParent ? p.innerHTML : "";
  });
  if (html) seen.add(html);
}
console.log(
  "popups",
  seen.size,
  JSON.stringify([...seen].sort()).slice(0, 1500),
);
await page.mouse.move(5, 5);
await page.waitForTimeout(500);
const burst = await page.evaluate(async () => {
  const el = document.querySelector(".ol-viewport");
  const r = el.getBoundingClientRect();
  window.__gid = 0;
  const t0 = performance.now();
  let frames = 0;
  for (let f = 0; f < 120; f++) {
    for (let k = 0; k < 8; k++) {
      const i = f * 8 + k;
      el.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          pointerId: 1,
          pointerType: "mouse",
          isPrimary: true,
          clientX: r.left + 30 + ((i * 7) % 860),
          clientY: r.top + 30 + ((i * 3) % 480),
        }),
      );
    }
    await new Promise((res) => requestAnimationFrame(res));
    frames++;
  }
  return {
    events: 960,
    frames,
    ms: Math.round(performance.now() - t0),
    getImageData: window.__gid,
  };
});
console.log("burst", JSON.stringify(burst));
await browser.close();
