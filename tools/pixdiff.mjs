/* Pixel-diff two renderings of the same spread.

   The Skills port is a hand transcription of ~480 lines of inline styles, so the only
   trustworthy signal that it is faithful is a zero-pixel diff against the document it
   came from. The most likely drift is invisible to the eye: HTML collapses newline +
   indent to a single space, JSX strips whitespace-only lines between elements, so a
   missing {' '} shifts text by a fraction of a character.

   Usage (dev server or `vite preview` must already be running):

     node tools/pixdiff.mjs                                  # skills, all three viewports
     node tools/pixdiff.mjs --a /chapters/skills.html --b /skills-native
     node tools/pixdiff.mjs --base http://localhost:4173 --threshold 0

   Writes .pixdiff/<name>-a.png, -b.png and -diff.png for anything that fails.
   Exits non-zero on the first mismatch. */

import { chromium } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { mkdirSync, writeFileSync } from "node:fs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
};

const BASE = arg("base", "http://localhost:8081");
const A = arg("a", "/chapters/skills.html");
const B = arg("b", "/skills-native");
const SELECTOR = arg("selector", "[data-spread]");
const THRESHOLD = Number(arg("threshold", "0"));
const OUT = ".pixdiff";

/* The 1.12 anisotropic stretch in sheet-fit.js means the sheet is scaled differently on
   every aspect ratio, so one viewport proves very little. These three straddle it: 16:10,
   16:9 wide, and 16:9 small. */
const VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1280x720", width: 1280, height: 720 },
];

/* A screenshot is only comparable if the paper has stopped moving. The grain, sweeps and
   drifting dust never finish on their own, and the entry stagger is 1.4s of motion, so
   both documents are frozen the same way before capture:
     - reduced motion, which is the documented "no stagger" branch in every chapter;
     - every running animation paused, which catches the always-on CSS ambience;
     - fonts settled, because [data-head] is nowrap + scaleX(0.78) at 148px and a
       fallback face moves the whole masthead. */
async function shoot(page, url, viewport) {
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  await page.waitForSelector(SELECTOR, { timeout: 15000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.getAnimations().forEach((a) => {
      a.currentTime = 0;
      a.pause();
    });
  });
  // One more frame so the paused state is what actually composited.
  await page.evaluate(() => new Promise(requestAnimationFrame));
  return PNG.sync.read(await page.locator(SELECTOR).first().screenshot());
}

const run = async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  let failures = 0;

  for (const vp of VIEWPORTS) {
    const a = await shoot(page, A, vp);
    const b = await shoot(page, B, vp);

    if (a.width !== b.width || a.height !== b.height) {
      console.error(
        `FAIL ${vp.name}: size ${a.width}x${a.height} vs ${b.width}x${b.height}`,
      );
      failures++;
      continue;
    }

    const diff = new PNG({ width: a.width, height: a.height });
    const differing = pixelmatch(a.data, b.data, diff.data, a.width, a.height, {
      threshold: 0.05,
    });

    if (differing > THRESHOLD) {
      console.error(`FAIL ${vp.name}: ${differing} pixels differ`);
      writeFileSync(`${OUT}/${vp.name}-a.png`, PNG.sync.write(a));
      writeFileSync(`${OUT}/${vp.name}-b.png`, PNG.sync.write(b));
      writeFileSync(`${OUT}/${vp.name}-diff.png`, PNG.sync.write(diff));
      failures++;
    } else {
      console.log(`ok   ${vp.name}: ${differing} pixels differ`);
    }
  }

  await browser.close();
  if (failures) {
    console.error(`\n${failures}/${VIEWPORTS.length} viewports differ. See ${OUT}/.`);
    process.exit(1);
  }
  console.log(`\n${A} and ${B} are identical at every viewport.`);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
