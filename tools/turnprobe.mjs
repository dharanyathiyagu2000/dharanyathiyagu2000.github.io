/* Measure the blank window after a chapter turn.

   The turn itself was never the problem. What the reader saw was the destination frame
   being destroyed and reloaded a few milliseconds after the leaf landed, then booting
   again in front of them. This samples what is actually on screen so that gap is a number
   rather than an impression.

   Every 20ms it walks down to the deepest visible chapter document and counts how many of
   the spread's blocks have a computed opacity above 0.05. It also logs iframe
   attach/detach, so a reload shows up explicitly instead of having to be inferred from
   the ink curve.

   Usage: node tools/turnprobe.mjs [fromRoute] [linkText]
   e.g.   node tools/turnprobe.mjs work "THE TOOLKIT"
          node tools/turnprobe.mjs contact "THE TOOLKIT" */

import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:8081";
const FROM = process.argv[2] ?? "work";
const LINK = process.argv[3] ?? "THE TOOLKIT";
const SAMPLE_MS = 20;
const WATCH_MS = 5000;

/* Runs in the page. Returns one sample per SAMPLE_MS until WATCH_MS is up. */
const sample = (sampleMs, watchMs) =>
  new Promise((resolve) => {
    const out = [];
    const start = performance.now();

    const deepestVisibleDoc = () => {
      let doc = document;
      for (let depth = 0; depth < 4; depth++) {
        const frames = Array.from(doc.querySelectorAll("iframe")).filter((f) => {
          const s = getComputedStyle(f);
          return s.opacity !== "0" && s.display !== "none";
        });
        const next = frames[frames.length - 1];
        let inner = null;
        try {
          inner = next && next.contentDocument;
        } catch {
          inner = null;
        }
        if (!inner || !inner.querySelector("[data-spread], [data-stage]")) break;
        doc = inner;
      }
      return doc;
    };

    const tick = () => {
      const doc = deepestVisibleDoc();
      const blocks = [];
      doc.querySelectorAll("[data-spread] [data-page], [data-stage]").forEach((pg) => {
        Array.from(pg.children).forEach((c) => {
          if (c.getAttribute("aria-hidden") === "true") return;
          if (!(c.textContent || "").trim() && !c.querySelector("img, svg")) return;
          blocks.push(c);
        });
      });
      const lit = blocks.filter(
        (b) => parseFloat(getComputedStyle(b).opacity || "1") > 0.05,
      ).length;
      out.push({ at: Math.round(performance.now() - start), lit, total: blocks.length });
      if (performance.now() - start < watchMs) setTimeout(tick, sampleMs);
      else resolve(out);
    };
    tick();
  });

const run = async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });

  let t0 = Date.now();
  const events = [];
  const log = (what) => (f) =>
    events.push({ at: Date.now() - t0, what, url: f.url().replace(BASE, "") });
  page.on("frameattached", log("attach"));
  page.on("framedetached", log("detach"));

  await page.goto(`${BASE}/${FROM === "index" ? "" : FROM}`);
  await page.waitForTimeout(2500); // let the origin chapter boot and set itself

  t0 = Date.now();
  events.length = 0;
  const samples = sampleIn(page);
  await page.waitForTimeout(120);
  await page
    .frameLocator("iframe")
    .locator("a[data-next]", { hasText: LINK })
    .first()
    .click();

  const data = await samples;

  const total = Math.max(...data.map((d) => d.total), 0);
  const settled = data.find((d) => d.total > 0 && d.lit >= d.total - 1);

  let runStart = null;
  let worst = { len: 0, from: 0, to: 0 };
  for (const d of data) {
    const blank = d.total === 0 || d.lit <= 1;
    if (blank && runStart === null) runStart = d.at;
    if (!blank && runStart !== null) {
      if (d.at - runStart > worst.len)
        worst = { len: d.at - runStart, from: runStart, to: d.at };
      runStart = null;
    }
  }

  console.log(`\n/${FROM}  ->  "${LINK}"      ${total} blocks on the destination`);
  console.log(
    `longest blank window : ${worst.len}ms   (${worst.from}ms -> ${worst.to}ms after click)`,
  );
  console.log(`all blocks lit by    : ${settled ? settled.at + "ms" : "never"}`);

  console.log(`\nframe lifecycle:`);
  if (!events.length) console.log("  (none — no frame was created or destroyed)");
  for (const e of events.slice(0, 14)) {
    console.log(`  ${String(e.at).padStart(5)}ms  ${e.what.padEnd(6)} ${e.url}`);
  }

  await browser.close();
};

const sampleIn = (page) =>
  page.evaluate(
    ([src, s, w]) => new Function("return " + src)()(s, w),
    [sample.toString(), SAMPLE_MS, WATCH_MS],
  );

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
