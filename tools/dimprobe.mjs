/* Why does the whole spread dim for a moment after a turn?

   Three mechanisms could produce it and two of them are the design working as written, so
   guessing is worthless — this measures all three at once and lets the data pick.

     1. the turn overlay dissolving   (page-turn.js:344-347, 0.24s over a dark gradient)
     2. PointerHub's filings/hot      (pointer-hub.js:81-92, full-viewport multiply layers
                                       that fade in on pointer activity, out after 2600ms)
     3. a mistimed frame hand-off     (ChapterHost retiring the outgoing frame too early)

   It records, per painted frame, the mean luminance of the viewport; and every 50ms from
   inside the page, the state of everything that could be responsible. Correlating the two
   answers it:

     luminance recovers as overlay opacity -> 0        => (1), by design
     luminance dips while filings/hot rise to ~0.4     => (2), by design
     luminance steps at the moment a frame is removed  => (3), a real bug
     hostFrames > 1 for long, or cursors > 1           => a frame leak

   Usage: BASE=http://localhost:4173 node tools/dimprobe.mjs [fromRoute] [toHref] */

import { chromium } from "playwright";
import { PNG } from "pngjs";

const BASE = process.env.BASE ?? "http://localhost:4173";
const FROM = process.argv[2] ?? "/about";
const TO = process.argv[3] ?? "experience.html";
const WATCH_MS = 5000;

/* Runs in the top document. Walks to the chapter document actually on screen and reports
   everything that could be dimming it. */
const poll = (watchMs) =>
  new Promise((resolve) => {
    const out = [];
    const start = performance.now();

    const visibleDoc = () => {
      let doc = document;
      for (let i = 0; i < 5; i++) {
        const frames = Array.from(doc.querySelectorAll("iframe")).filter(
          (f) => getComputedStyle(f).opacity !== "0" && getComputedStyle(f).display !== "none",
        );
        const next = frames[frames.length - 1];
        let inner = null;
        try {
          inner = next && next.contentDocument;
        } catch {
          inner = null;
        }
        if (!inner || !inner.querySelector("[data-spread],[data-stage]")) break;
        doc = inner;
      }
      return doc;
    };

    const op = (doc, sel) => {
      const el = doc.querySelector(sel);
      return el ? Number(getComputedStyle(el).opacity).toFixed(2) : "-";
    };

    const tick = () => {
      const doc = visibleDoc();

      // The turn overlay: page-turn.js builds it with perspective + z-index 60, which is
      // exactly how clearStage() identifies it (page-turn.js:429-430).
      let overlay = "-";
      for (const n of Array.from(doc.body ? doc.body.children : [])) {
        const s = n.style;
        if (s && s.perspective && s.zIndex === "60") {
          overlay = Number(getComputedStyle(n).opacity).toFixed(2);
          break;
        }
      }

      // Cursor rigs across every live document, to catch a leaked PointerHub.
      let cursors = document.querySelectorAll("[data-cursor]").length;
      for (const f of Array.from(document.querySelectorAll("iframe"))) {
        try {
          cursors += f.contentDocument.querySelectorAll("[data-cursor]").length;
        } catch {
          /* ignore */
        }
      }

      out.push({
        at: Math.round(performance.now() - start),
        overlay,
        filings: op(doc, "[data-filings]"),
        hot: op(doc, "[data-hot]"),
        hostFrames: document.querySelectorAll("#chapter-host > iframe").length,
        cursors,
      });

      if (performance.now() - start < watchMs) setTimeout(tick, 50);
      else resolve(out);
    };
    tick();
  });

const meanLuma = (png) => {
  let sum = 0;
  let n = 0;
  for (let y = 0; y < png.height; y += 6) {
    for (let x = 0; x < png.width; x += 6) {
      const i = (png.width * y + x) << 2;
      sum += 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2];
      n++;
    }
  }
  return sum / n;
};

const run = async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  const cdp = await page.context().newCDPSession(page);

  const shots = [];
  let t0 = 0;
  cdp.on("Page.screencastFrame", async (f) => {
    const at = Date.now() - t0;
    try {
      await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId });
    } catch {
      /* session can outlive the page */
    }
    shots.push({ at, data: f.data });
  });

  await page.goto(BASE + FROM);
  await page.waitForTimeout(2600);

  await cdp.send("Page.startScreencast", {
    format: "png",
    everyNthFrame: 1,
    maxWidth: 600,
    maxHeight: 340,
  });

  t0 = Date.now();
  const samples = page.evaluate(
    ([src, w]) => new Function("return " + src)()(w),
    [poll.toString(), WATCH_MS],
  );
  await page.waitForTimeout(100);

  const clickAt = Date.now() - t0;
  await page
    .frameLocator("iframe")
    .locator(`a[data-next][href="${TO}"]`)
    .first()
    .click();

  const state = await samples;
  await cdp.send("Page.stopScreencast");
  await browser.close();

  const luma = shots.map((s) => ({ at: s.at, l: meanLuma(PNG.sync.read(Buffer.from(s.data, "base64"))) }));
  const peak = Math.max(...luma.map((p) => p.l));

  console.log(`${FROM} -> ${TO}   click at ${clickAt}ms, ${luma.length} painted frames\n`);
  console.log("    ms   luma  bar                        overlay filings  hot  frames cursors");

  for (const s of state) {
    // Nearest painted frame to this sample.
    const near = luma.reduce(
      (best, p) => (Math.abs(p.at - s.at) < Math.abs(best.at - s.at) ? p : best),
      luma[0] ?? { at: 0, l: 0 },
    );
    const pct = peak ? near.l / peak : 0;
    const bar = "#".repeat(Math.round(pct * 24)).padEnd(24);
    console.log(
      `  ${String(s.at).padStart(4)}  ${near.l.toFixed(1).padStart(5)}  ${bar}  ` +
        `${String(s.overlay).padStart(6)}  ${String(s.filings).padStart(6)} ${String(s.hot).padStart(5)}  ` +
        `${String(s.hostFrames).padStart(5)}  ${String(s.cursors).padStart(6)}`,
    );
  }

  const maxFrames = Math.max(...state.map((s) => s.hostFrames));
  const maxCursors = Math.max(...state.map((s) => s.cursors));
  console.log(
    `\npeak luma ${peak.toFixed(1)} · most sibling frames at once ${maxFrames} · most cursor rigs ${maxCursors}`,
  );
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
