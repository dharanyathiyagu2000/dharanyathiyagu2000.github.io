/* End-to-end acceptance check for chapter navigation.

   Drives three real turns and the Back button, and after each one reports the three things
   that have to hold:

     url       — the address bar tracks the chapter on screen
     h1        — the chapter actually on screen is the one that was asked for
     nesting   — how many iframes deep the visible spread is

   Nesting is the one that is easy to lose. issueRoot() (page-turn.js:38-44) never climbs
   out of a chapter frame, so preload() builds its offscreen chapters INSIDE the current
   one. Something has to flatten that or every turn adds a level; ChapterHost does it by
   replacing the frame once the replacement has inked. A nesting figure that climbs 1, 2,
   3 across the three hops means the flattening has been lost.

   Usage: BASE=http://localhost:4173 node tools/accept.mjs
   Run it against `vite preview`, not the dev server — StrictMode double-invokes effects
   in development and muddies the frame lifecycle. */

import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:4173";
// Not "." — that scattered 1.1MB screenshots across the repo root.
const OUT = process.env.OUT ?? ".artifacts";
const SETTLE_MS = 3200;

const inspect = (page) =>
  page.evaluate(() => {
    let doc = document;
    let depth = 0;
    for (let i = 0; i < 6; i++) {
      const frames = Array.from(doc.querySelectorAll("iframe")).filter(
        (f) => getComputedStyle(f).opacity !== "0",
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
      depth++;
    }
    return {
      depth,
      heading: (doc.querySelector("h1")?.textContent || "").trim(),
      // The real leak metric. Frames live in #chapter-host as SIBLINGS, so depth cannot
      // see them pile up — and mid-hand-off depth reads 2 anyway, because the outgoing
      // frame legitimately still holds the nested chapter the turn promoted.
      hostFrames: document.querySelectorAll("#chapter-host > iframe").length,
    };
  });

const report = async (page, label) => {
  const { depth, heading, hostFrames } = await inspect(page);
  const path = new URL(page.url()).pathname;
  console.log(
    `${label.padEnd(26)} url=${path.padEnd(11)} frames=${hostFrames} nesting=${depth}  h1="${heading}"`,
  );
  return { depth, heading, path, hostFrames };
};

const hop = async (page, linkText, label) => {
  await page
    .frameLocator("iframe")
    .locator("a[data-next]", { hasText: linkText })
    .first()
    .click();
  await page.waitForTimeout(SETTLE_MS);
  const r = await report(page, label);
  await page.screenshot({ path: `${OUT}/after-${label}.png` });
  return r;
};

/* A deep link has no turn to ride in on: ChapterHost must build the frame and show it
   immediately. The cover and colophon are single [data-stage] sheets rather than two-page
   spreads, so they exercise the other half of the readiness test. */
const deepLinks = async (browser) => {
  console.log("deep links:");
  let bad = 0;
  for (const path of ["/", "/about", "/experience", "/work", "/skills", "/contact", "/end"]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await page.goto(BASE + path);
    await page.waitForTimeout(2500);
    const { depth, heading } = await inspect(page);
    const ok = depth === 1 && heading.length > 0;
    if (!ok) bad++;
    console.log(`  ${path.padEnd(12)} nesting=${depth}  h1="${heading}"  ${ok ? "" : "<-- FAILED"}`);
    await page.close();
  }
  return bad;
};

const run = async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });

  await page.goto(`${BASE}/work`);
  await page.waitForTimeout(2500);
  const results = [await report(page, "start /work")];

  results.push(await hop(page, "THE TOOLKIT", "work-to-skills"));
  results.push(await hop(page, "THE CONTACT SHEET", "skills-to-contact"));
  results.push(await hop(page, "THE TOOLKIT", "contact-to-skills"));

  const from = new URL(page.url()).pathname;
  await page.goBack();
  await page.waitForTimeout(SETTLE_MS);
  results.push(await report(page, `back from ${from}`));

  console.log("");
  const badLinks = await deepLinks(browser);
  await browser.close();

  const leaking = results.some((r) => r.hostFrames > 1);
  const blank = results.some((r) => !r.heading);
  console.log(
    `\nno frames left behind : ${leaking ? "NO — a hand-off did not retire its outgoing frame" : "yes"}`,
  );
  console.log(`every hop showed a chapter : ${blank ? "NO — one landed blank" : "yes"}`);
  console.log(`every deep link rendered   : ${badLinks ? `NO — ${badLinks} failed` : "yes"}`);
  if (leaking || blank || badLinks) process.exit(1);
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
