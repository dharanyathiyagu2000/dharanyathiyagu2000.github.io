/* Does the plain edition actually work on a phone?

   Every assertion here exists because the desktop design would fail it. The spread is a
   fixed 1796x1010 sheet scaled to fit, which is how it reaches 3.8px type on a 390px phone,
   and every chapter document sets html,body{overflow:hidden}, so a page that inherits either
   of those is broken in a way that is easy to ship and hard to notice.

   Nothing on this edition is scaled, so a computed font size IS the size the reader gets —
   no effective-scale arithmetic, unlike tools/inkprobe.mjs and tools/dimprobe.mjs.

   Usage: BASE=http://localhost:4173 node tools/mobileprobe.mjs
   Run against `vite preview`. */

import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:4173";
const OUT = process.env.OUT ?? ".artifacts";

const DEVICES = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x800", width: 360, height: 800 },
  { name: "320x568", width: 320, height: 568 },
  { name: "844x390", width: 844, height: 390 },
];

/* Every route now has a mobile edition. Kept as an explicit list rather than derived, so
   adding a route to the issue without a mobile page shows up as an untested gap here. */
const PORTED = ["/", "/about", "/experience", "/work", "/skills", "/contact", "/end"];

const BODY_MIN = 16;
const SMALL_MIN = 13;
const TAP_MIN = 44;

/* Form controls are held to the body floor regardless of classification: below 16px iOS
   Safari zooms the page on focus and leaves the reader inside a magnified fragment of the
   form. This is the one size on the page that is a functional requirement, not a
   typographic preference. */
const FIELD_MIN = 16;

/* Runs in the page, so the thresholds have to travel as an argument — module scope here is
   not visible there. */
const audit = ({ BODY_MIN, SMALL_MIN, TAP_MIN, FIELD_MIN }) => {
  const problems = [];
  const seen = new Set();

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };

  const label = (el) => {
    const id = el.id ? `#${el.id}` : "";
    const cls = el.className && typeof el.className === "string"
      ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".")
      : "";
    return `${el.tagName.toLowerCase()}${id}${cls}`;
  };

  // --- type size. Only elements that directly own text, so a wrapper is not blamed for
  // its child's size.
  for (const el of Array.from(document.querySelectorAll(".m-root *"))) {
    const ownText = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent.trim())
      .join("");
    if (!ownText || !visible(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    /* Two floors, because this design has two registers. Running text has to clear
       BODY_MIN. Labels — the uppercase letterspaced section rules, the kicker, metric
       captions, the definition terms — are set smaller on purpose and only have to clear
       SMALL_MIN. Anything that is neither is treated as running text, so a new section kind
       is held to the stricter bar by default rather than slipping through. */
    const isLabel = el.matches(
      ".m-note, .m-kicker, .m-section > h2, .m-metrics span, .m-pairs dt, .m-form label," +
        " figcaption, .m-notice p, .m-notice button",
    );
    const floor = isLabel ? SMALL_MIN : BODY_MIN;
    if (px < floor) {
      problems.push(`type ${px}px < ${floor}px on ${label(el)} — "${ownText.slice(0, 40)}"`);
    }
  }

  // --- form fields must not trigger the iOS focus zoom
  for (const el of Array.from(document.querySelectorAll(".m-form input, .m-form textarea"))) {
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (px < FIELD_MIN) {
      problems.push(`field ${px}px < ${FIELD_MIN}px on ${label(el)} — iOS will zoom on focus`);
    }
  }

  // --- tap targets
  for (const el of Array.from(
    document.querySelectorAll(".m-root a, .m-root button, .m-root [role=button]"),
  )) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.height < TAP_MIN || r.width < TAP_MIN) {
      problems.push(
        `tap target ${Math.round(r.width)}x${Math.round(r.height)} < ${TAP_MIN} on ${label(el)}`,
      );
    }
    if (r.right > window.innerWidth + 1 || r.left < -1) {
      problems.push(`tap target off-screen horizontally: ${label(el)}`);
    }
  }

  // --- images inside the viewport
  for (const img of Array.from(document.querySelectorAll(".m-root img"))) {
    if (!visible(img)) continue;
    const r = img.getBoundingClientRect();
    if (r.width > window.innerWidth + 1) {
      problems.push(`image ${Math.round(r.width)}px wider than viewport: ${img.src}`);
    }
  }

  // --- the designed edition must not be present at all
  if (document.querySelector("#chapter-host")) problems.push("#chapter-host present on mobile");
  if (document.querySelector("iframe")) problems.push("an iframe is present on mobile");
  if (document.querySelectorAll("[data-cursor]").length) {
    problems.push("a crosshair rig was installed on a touch device");
  }

  // --- a heading, and the notice
  const h1 = document.querySelector(".m-root h1");
  if (!h1 || !h1.textContent.trim()) problems.push("no non-empty h1");

  return {
    problems: problems.filter((p) => !seen.has(p) && seen.add(p)),
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    heading: h1 ? h1.textContent.trim() : null,
    hasNotice: !!document.querySelector(".m-notice"),
  };
};

const run = async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  let failures = 0;

  for (const d of DEVICES) {
    for (const route of PORTED) {
      const ctx = await browser.newContext({
        viewport: { width: d.width, height: d.height },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const page = await ctx.newPage();
      await page.goto(BASE + route);
      await page.waitForSelector(".m-root", { timeout: 10000 });
      await page.waitForTimeout(400);

      const r = await page.evaluate(audit, { BODY_MIN, SMALL_MIN, TAP_MIN, FIELD_MIN });
      const problems = [...r.problems];

      // Horizontal overflow — the most common mobile defect there is.
      if (r.scrollWidth > r.innerWidth + 1) {
        problems.push(`horizontal overflow: scrollWidth ${r.scrollWidth} > ${r.innerWidth}`);
      }

      // Does it actually scroll? This is the assertion that catches inheriting
      // html,body{overflow:hidden} from the designed edition.
      if (r.scrollHeight > r.innerHeight) {
        await page.evaluate(() => window.scrollTo(0, 400));
        const y = await page.evaluate(() => window.scrollY);
        if (y < 100) problems.push(`page does not scroll (scrollY stayed ${y})`);
        await page.evaluate(() => window.scrollTo(0, 0));
      }

      // The notice must appear, dismiss, and stay dismissed across a reload.
      if (!r.hasNotice) {
        problems.push("notice bar absent on a fresh visit");
      } else {
        await page.getByRole("button", { name: /got it/i }).click();
        if (await page.locator(".m-notice").count()) problems.push("notice did not dismiss");
        await page.reload();
        await page.waitForSelector(".m-root");
        if (await page.locator(".m-notice").count()) {
          problems.push("notice came back after a reload");
        }
      }

      const tag = `${d.name} ${route}`;
      if (problems.length) {
        failures++;
        console.log(`FAIL ${tag}  "${r.heading}"`);
        for (const p of problems.slice(0, 12)) console.log(`       ${p}`);
        await page.screenshot({
          path: `${OUT}/mobile-fail-${d.name}${route.replace(/\//g, "-")}.png`,
          fullPage: true,
        });
      } else {
        console.log(
          `ok   ${tag.padEnd(20)} "${r.heading}"  ${r.scrollHeight}px of scroll`,
        );
      }

      await ctx.close();
    }
  }

  await browser.close();
  console.log(
    `\n${PORTED.length} route(s) x ${DEVICES.length} devices · ${failures} failing`,
  );
  if (failures) process.exit(1);
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
