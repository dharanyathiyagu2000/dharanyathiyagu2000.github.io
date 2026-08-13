/* Measure how long a chapter document takes to become "inked".

   page-turn.js's preload() (public/page-turn.js:95-107) polls a hidden iframe every 40ms,
   up to 45 tries (1.8s), waiting for [data-spread] [data-page] to hold two pages with more
   than 20 characters of text. If it gives up, promote() reveals the frame anyway — and the
   reader sees bare paper until the chapter finishes booting on its own.

   This replays that exact poll and reports both the ink time and the timing of every
   network request the document makes, so a slow boot can be attributed to a specific
   resource rather than guessed at.

   Usage: node tools/inkprobe.mjs [chapter ...]        (default: all seven) */

import { chromium } from "playwright";

const BASE = "http://localhost:8081";
const CHAPTERS =
  process.argv.slice(2).length > 0
    ? process.argv.slice(2)
    : ["index", "about", "experience", "work", "skills", "contact", "end"];

/* The readiness test from page-turn.js:100-103, verbatim in spirit: two inked pages for a
   spread, or one inked sheet for the cover. */
const INKED = () => {
  const pages = document.querySelectorAll("[data-spread] [data-page]");
  if (pages.length >= 2 && (pages[0].textContent || "").trim().length > 20) return true;
  const sheet = document.querySelector("[data-stage]");
  return !!(sheet && (sheet.textContent || "").trim().length > 20);
};

const POLL_INTERVAL = 40;
const POLL_TRIES = 45;
const BUDGET = POLL_INTERVAL * POLL_TRIES;

const probe = async (page, chapter) => {
  const requests = [];
  const started = Date.now();
  const onDone = (res) => {
    const url = res.url();
    if (url.startsWith(BASE) && !url.includes("/chapters/")) return; // local noise
    requests.push({ at: Date.now() - started, url: url.replace(BASE, "") });
  };
  page.on("requestfinished", (r) => onDone(r.response ? r : r));
  page.on("response", onDone);

  await page.goto(`${BASE}/chapters/${chapter}.html`, { waitUntil: "commit" });

  let inkedAt = null;
  for (let i = 0; i <= POLL_TRIES + 40; i++) {
    if (await page.evaluate(INKED)) {
      inkedAt = Date.now() - started;
      break;
    }
    await page.waitForTimeout(POLL_INTERVAL);
  }

  const verdict =
    inkedAt === null
      ? "NEVER INKED"
      : inkedAt > BUDGET
        ? `LATE by ${inkedAt - BUDGET}ms — preload gives up at ${BUDGET}ms`
        : "ok";

  console.log(
    `${chapter.padEnd(11)} inked at ${String(inkedAt ?? "-").padStart(5)}ms   ${verdict}`,
  );

  const remote = requests
    .filter((r) => r.url.startsWith("http"))
    .sort((a, b) => a.at - b.at);
  for (const r of remote) {
    console.log(`   ${String(r.at).padStart(5)}ms  ${r.url.slice(0, 96)}`);
  }
  page.removeAllListeners();
};

const run = async () => {
  const browser = await chromium.launch();
  console.log(`preload budget: ${POLL_TRIES} tries x ${POLL_INTERVAL}ms = ${BUDGET}ms\n`);
  for (const chapter of CHAPTERS) {
    const page = await browser.newPage();
    await probe(page, chapter);
    await page.close();
  }
  await browser.close();
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
