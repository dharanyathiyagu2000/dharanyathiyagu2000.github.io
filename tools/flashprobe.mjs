/* Detect the frame hand-off flash.

   When ChapterHost swaps the chapter iframe, there must never be an instant where the
   outgoing frame is gone and the replacement has not painted — the viewport would fall
   through to #17110d and the reader sees a dark screen.

   This cannot be measured from inside the page: during the gap there is no document to
   sample, and JS cannot observe what the compositor did or did not raster. So it watches
   the pixels instead, via a CDP screencast, which delivers a frame whenever the page
   actually paints and does not stall the page the way repeated page.screenshot() does.

   A frame counts as dark when nearly every sampled pixel is the page background. One dark
   frame after a turn has landed is the bug.

   Usage: BASE=http://localhost:4173 node tools/flashprobe.mjs
   Run against `vite preview`, not the dev server. */

import { chromium } from "playwright";
import { PNG } from "pngjs";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:4173";
const BG = { r: 0x17, g: 0x11, b: 0x0d };
const TOLERANCE = 26; // per-channel; the desk gradient sits just above the flat bg
/* Was 0.985, which only caught a total blackout. A frame captured from a real recording
   showed the spread 85.8% dark — mostly unpainted raster tiles with a strip of paper left
   at the top — and sailed straight through, so this probe reported "no dark frames" while
   the reader was plainly seeing one. Anything approaching half the page is a defect. */
const DARK_FRACTION = 0.4;
// Matches tools/accept.mjs: must outlast ChapterHost's 3s patience timeout.
const SETTLE_MS = 5000;

/* The reported path, by default. It has to run in one session without reloading: the
   failure depends on animation load accumulated across hops and does not reproduce on a
   single turn.

   START=/skills HOPS=contact.html,skills.html,contact.html  drives the intermittent case
   instead. */
const START = process.env.START ?? "/about";
const HOPS = (process.env.HOPS ?? "experience.html,work.html,skills.html").split(",");
let previousLabel = START.replace("/", "");
const WALK = HOPS.map((href) => {
  const to = href.replace(/\.html$/, "");
  const label = `${previousLabel} -> ${to}`;
  previousLabel = to;
  return { href, label };
});

const isDark = (png) => {
  let dark = 0;
  let seen = 0;
  // Every 8th pixel on both axes: enough to characterise a full-viewport wash.
  for (let y = 0; y < png.height; y += 8) {
    for (let x = 0; x < png.width; x += 8) {
      const i = (png.width * y + x) << 2;
      seen++;
      if (
        Math.abs(png.data[i] - BG.r) <= TOLERANCE &&
        Math.abs(png.data[i + 1] - BG.g) <= TOLERANCE &&
        Math.abs(png.data[i + 2] - BG.b) <= TOLERANCE
      ) {
        dark++;
      }
    }
  }
  return { dark: dark / seen >= DARK_FRACTION, ratio: dark / seen };
};

const run = async () => {
  const browser = await chromium.launch();
  /* Viewport size matters here, not just as a detail: the artifact is unpainted raster
     tiles of a full-viewport iframe layer, and raster cost scales with area. A 2560x1440
     window is ~3x the pixels of 1400x800 and is what the reader actually uses. */
  const page = await browser.newPage({
    viewport: { width: Number(process.env.VW ?? 1400), height: Number(process.env.VH ?? 800) },
  });
  const cdp = await page.context().newCDPSession(page);

  const frames = [];
  const lifecycle = [];
  let t0 = Date.now();
  page.on("frameattached", (f) =>
    lifecycle.push({ at: Date.now() - t0, what: "attach", url: f.url().replace(BASE, "") }),
  );
  page.on("framedetached", (f) =>
    lifecycle.push({ at: Date.now() - t0, what: "detach", url: f.url().replace(BASE, "") }),
  );
  page.on("framenavigated", (f) =>
    lifecycle.push({ at: Date.now() - t0, what: "nav", url: f.url().replace(BASE, "") }),
  );
  cdp.on("Page.screencastFrame", async (f) => {
    const at = Date.now() - t0;
    try {
      await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId });
    } catch {
      /* the session can outlive the page */
    }
    frames.push({ at, data: f.data });
  });

  /* Started before the first navigation on purpose. The very first load genuinely does
     show the background while the opening chapter boots — nothing is covering it yet —
     so those frames are a positive control: if the detector reports nothing at all,
     including there, it is broken rather than the code being clean. */
  await cdp.send("Page.startScreencast", {
    format: "png",
    everyNthFrame: 1,
    maxWidth: 700,
    maxHeight: 400,
  });

  const marks = [{ at: 0, label: "initial load (positive control)" }];
  t0 = Date.now();

  await page.goto(BASE + START);
  await page.waitForTimeout(2500);
  for (const hop of WALK) {
    marks.push({ at: Date.now() - t0, label: hop.label });
    await page
      // The frame the reader is looking at. During a hand-off two exist as siblings — the
    // replacement is inserted BEFORE the live one, so the visible frame is the last child.
    .frameLocator("#chapter-host > iframe:last-of-type")
      .locator(`a[data-next][href="${hop.href}"]`)
      .first()
      .click();
    await page.waitForTimeout(SETTLE_MS);
  }

  await cdp.send("Page.stopScreencast");
  const finalPath = new URL(page.url()).pathname;
  await browser.close();

  console.log(
    `captured ${frames.length} painted frames over ${WALK.length} turns, ended on ${finalPath}\n`,
  );

  const dark = [];
  for (const f of frames) {
    const png = PNG.sync.read(Buffer.from(f.data, "base64"));
    const v = isDark(png);
    if (v.dark) dark.push({ at: f.at, ratio: v.ratio, png });
  }

  for (const m of marks) console.log(`  ${String(m.at).padStart(5)}ms  click: ${m.label}`);

  // Always report the worst frame, so "clean" is a number rather than a silent boolean.
  let worstRatio = 0;
  for (const f of frames) {
    const png = PNG.sync.read(Buffer.from(f.data, "base64"));
    const r = isDark(png).ratio;
    if (r > worstRatio) worstRatio = r;
  }
  console.log(`darkest single frame: ${(worstRatio * 100).toFixed(1)}% of the page`);

  if (!dark.length) {
    console.log(`no frame exceeded ${DARK_FRACTION * 100}% — the hand-off looks clean.`);
    return;
  }

  // Group consecutive dark frames into runs so a 2-frame blip reads as one event.
  const runs = [];
  for (const d of dark) {
    const last = runs[runs.length - 1];
    if (last && d.at - last.to <= 120) {
      last.to = d.at;
      last.n++;
    } else runs.push({ from: d.at, to: d.at, n: 1 });
  }

  /* Write the first frame of each run out. "Nearly all background" is a crude predicate
     and a wash of dark desk can satisfy it for reasons that are not a hand-off gap, so the
     evidence has to be looked at rather than trusted. */
  const OUT = process.env.OUT ?? ".flashprobe";
  mkdirSync(OUT, { recursive: true });

  console.log(`\nDARK RUNS (${runs.length}):`);
  for (const r of runs) {
    const first = dark.find((d) => d.at === r.from);
    if (first) writeFileSync(`${OUT}/dark-${r.from}ms.png`, PNG.sync.write(first.png));
    const after = marks.filter((m) => m.at <= r.from).pop();
    console.log(
      `  ${String(r.from).padStart(5)}ms -> ${String(r.to).padStart(5)}ms  (${r.n} frames, ${r.to - r.from}ms)   after "${after ? after.label : "start"}"`,
    );
    // What the frame tree was doing either side of the gap is the whole diagnosis.
    for (const e of lifecycle.filter((e) => e.at > r.from - 700 && e.at < r.to + 400)) {
      console.log(
        `        ${String(e.at).padStart(5)}ms  ${e.what.padEnd(6)} ${e.url || "(blank)"}`,
      );
    }
  }
  process.exitCode = 1;
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
