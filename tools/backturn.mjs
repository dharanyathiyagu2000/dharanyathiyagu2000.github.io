/* Does the browser's Back button play the page turn?
 *
 * Landing on the right chapter is not the same as turning to it — the first version of the
 * Back fix did the former and cut straight to the destination. This watches for the turn
 * overlay itself: page-turn.js stages every turn in a fixed z-index:60 element carrying a
 * perspective, which is the same signature clearStage() uses to find one (page-turn.js:429).
 *
 * Usage: BASE=http://localhost:4175 node tools/backturn.mjs */

import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:4175";
const LIVE_FRAME = "#chapter-host > iframe:last-of-type";
const SETTLE_MS = 5000;

/* Poll every 25ms for a staging overlay in any live document. Returns how long one was on
   screen, and the peak rotation seen on the leaf — a turn that never rotates is not a turn. */
const watchForTurn = (ms) =>
  new Promise((resolve) => {
    const t0 = performance.now();
    let frames = 0;
    let peak = 0;
    const tick = () => {
      const docs = [document];
      for (const f of Array.from(document.querySelectorAll("iframe"))) {
        try {
          if (f.contentDocument) docs.push(f.contentDocument);
          for (const g of Array.from(f.contentDocument.querySelectorAll("iframe"))) {
            if (g.contentDocument) docs.push(g.contentDocument);
          }
        } catch {
          /* ignore */
        }
      }
      for (const d of docs) {
        for (const n of Array.from(d.body ? d.body.children : [])) {
          if (!(n.style && n.style.perspective && n.style.zIndex === "60")) continue;
          frames++;
          // The leaf is the descendant carrying a 3D matrix mid-rotation.
          for (const el of Array.from(n.querySelectorAll("*"))) {
            const t = getComputedStyle(el).transform;
            if (t && t.startsWith("matrix3d")) {
              const p = t.slice(9, -1).split(",").map(Number);
              peak = Math.max(peak, Math.abs(p[2]), Math.abs(p[8]));
            }
          }
          break;
        }
      }
      if (performance.now() - t0 < ms) setTimeout(tick, 25);
      else resolve({ frames, peak: Number(peak.toFixed(3)) });
    };
    tick();
  });

const run = async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });

  await page.goto(`${BASE}/work`);
  await page.waitForTimeout(2600);

  // Click forward once so there is somewhere to go back to.
  await page
    .frameLocator(LIVE_FRAME)
    .locator("a[data-next]", { hasText: "THE TOOLKIT" })
    .first()
    .click();
  await page.waitForTimeout(SETTLE_MS);
  console.log(`forward click -> ${new URL(page.url()).pathname}`);

  // BACK — the thing under test.
  const watching = page.evaluate(watchForTurn.toString().length ? watchForTurn : null, 4500);
  await page.goBack();
  const seen = await watching;
  await page.waitForTimeout(SETTLE_MS);

  const path = new URL(page.url()).pathname;
  const h1 = await page.evaluate(() => {
    let doc = document;
    for (const f of Array.from(document.querySelectorAll("iframe"))) {
      try {
        if (f.contentDocument?.querySelector("h1")) doc = f.contentDocument;
      } catch {
        /* ignore */
      }
    }
    return (doc.querySelector("h1")?.textContent ?? "").trim();
  });

  console.log(`back            -> ${path}  h1="${h1}"`);
  console.log(
    `turn overlay    -> seen in ${seen.frames} samples, peak leaf rotation ${seen.peak}`,
  );
  console.log(
    seen.frames > 0 && seen.peak > 0.2
      ? "\nPASS: Back played the page turn."
      : "\nFAIL: Back changed chapter without turning.",
  );

  await browser.close();
  if (!(seen.frames > 0 && seen.peak > 0.2)) process.exitCode = 1;
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
