/* Does the cover teach its own easter egg?
 *
 * Hovering the portrait makes her wave. That is invisible to anyone who was not already
 * going to hover, so the cover now demonstrates it once and shows a tag as the pointer
 * approaches her. This drives a real mouse and checks all of it â€” including that neither
 * appears on a touchscreen, where the desktop cover cannot wave at all.
 *
 * Usage: BASE=http://localhost:4175 node tools/waveprobe.mjs */

import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:4175";

/* The real Frame object, not a FrameLocator â€” these helpers need `evaluate`, which only
   the former has. Taking the LAST matching frame matters: during a hand-off two cover
   documents can exist briefly, and the live one is the most recently attached. */
const coverFrame = (page) => {
  const all = page.frames().filter((f) => f.url().includes("/chapters/index.html"));
  return all[all.length - 1] ?? null;
};

const pose = (frame) =>
  frame.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const hand = q("[data-hand]");
    const body = q("[data-upbody]");
    const tags = Array.from(document.body.children).filter(
      (n) => (n.textContent || "").trim() === "HOVER — SHE WAVES BACK",
    );
    const tag = tags[0];
    return {
      waving: hand ? getComputedStyle(hand).opacity === "1" : false,
      handAnim: hand ? getComputedStyle(hand).animationName : "-",
      bodyUp: body ? getComputedStyle(body).opacity : "-",
      tagExists: !!tag,
      tagCount: tags.length,
      // Numeric, not `!== "0"`: the tag fades over 0.18s and a mid-fade value like
      // 0.0164 is invisible to a reader but not string-equal to zero.
      tagVisible: tag ? Number(getComputedStyle(tag).opacity) > 0.05 : false,
      tagOpacity: tag ? getComputedStyle(tag).opacity : "-",
      fine: matchMedia("(hover: hover) and (pointer: fine)").matches,
      learnt: (() => {
        try {
          return sessionStorage.getItem("issue.wave.learnt");
        } catch (e) {
          return "?";
        }
      })(),
    };
  });

/* Ask the page itself where her silhouette is, rather than guessing a coordinate: walk a
   grid through the figure cell and return the first point whose alpha the cover's own
   hit-test would accept. Returns viewport coordinates. */
const findHer = (frame) =>
  frame.evaluate(async () => {
    const cell = document.querySelector("[data-figure-cell]");
    if (!cell) return null;
    const r = cell.getBoundingClientRect();
    const img = new Image();
    img.src = "/assets/wave/rest.png";
    await new Promise((res) => {
      if (img.complete) return res();
      img.onload = res;
      img.onerror = res;
    });
    const c = document.createElement("canvas");
    c.width = 789;
    c.height = 996;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const sc = r.width / 740;
    for (let ly = 40; ly < 560; ly += 12) {
      for (let lx = 60; lx < 700; lx += 12) {
        const px = Math.round((lx * 789) / 740);
        const py = Math.round((ly * 996) / 934);
        if (ctx.getImageData(px, py, 1, 1).data[3] > 120) {
          return { x: Math.round(r.left + lx * sc), y: Math.round(r.top + ly * sc) };
        }
      }
    }
    return null;
  });

const emptySpot = (frame) =>
  frame.evaluate(() => {
    const r = document.querySelector("[data-figure-cell]").getBoundingClientRect();
    // Bottom-left of the cell: inside her box, well clear of the figure itself.
    return { x: Math.round(r.left + 18), y: Math.round(r.bottom - 24) };
  });

const run = async () => {
  const browser = await chromium.launch();
  let bad = 0;
  const check = (ok, label) => {
    console.log(`${ok ? "  ok  " : "  FAIL"} ${label}`);
    if (!ok) bad++;
  };

  // ---- fine pointer -------------------------------------------------------------
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(`${BASE}/`);
  await page.waitForTimeout(1500);

  // Park the mouse far from her, so the demonstration is not pre-empted by a stray hover.
  await page.mouse.move(20, 860);

  console.log("fine pointer:");
  let demoed = false;
  for (let i = 0; i < 40; i++) {
    const f = coverFrame(page);
    if (f) {
      const p = await pose(f).catch(() => null);
      if (p && p.waving && p.handAnim === "mg-wave") {
        demoed = true;
        break;
      }
    }
    await page.waitForTimeout(150);
  }
  check(demoed, "she waves once, unprompted");

  await page.waitForTimeout(2600); // let the demonstration finish
  const spot = await emptySpot(coverFrame(page));
  const nudge = async (p) => {
    await page.mouse.move(p.x, p.y);
    await page.mouse.move(p.x + 1, p.y); // a second move, so it is a real pointermove
    await page.waitForTimeout(400);
  };

  await nudge(spot);
  const near = await pose(coverFrame(page));
  check(near.tagVisible, "the tag shows when the pointer is near but not on her");
  check(!near.waving, "she is not waving from a near miss");

  const her = await findHer(coverFrame(page));
  check(!!her, "found a point on her silhouette");
  if (her) {
    await nudge(her);
    const on = await pose(coverFrame(page));
    check(on.waving && on.handAnim === "mg-wave", "hovering her makes her wave");
    check(!on.tagVisible, "the tag hides once she is waving");

    // Retired for the session.
    await nudge(spot);
    check(
      !(await pose(coverFrame(page))).tagVisible,
      "the tag does not come back after she has waved",
    );

    /* Still retired after leaving the cover and coming back — this is the case the flag
       exists for, since moving between chapters is normal here and re-prompting every time
       would nag. */
    await page.mouse.move(20, 860);
    await coverFrame(page)
      .locator('[data-chap][data-href="about.html"]')
      .first()
      .click();
    await page.waitForTimeout(5200);
    await page
      .frameLocator("#chapter-host > iframe:last-of-type")
      .locator("a[data-next][data-cover]")
      .first()
      .click();
    await page.waitForTimeout(5200);
    await nudge(spot);
    check(
      !(await pose(coverFrame(page))).tagVisible,
      "still retired after leaving the cover and returning",
    );

    /* But a reload IS a fresh visit and must bring it back — the first version stored this
       in sessionStorage, which survived reloads and meant a reader who had waved once could
       never see it again without closing the tab. */
    await page.reload();
    await page.mouse.move(20, 860);
    let backAgain = false;
    for (let i = 0; i < 40; i++) {
      const f = coverFrame(page);
      if (f) {
        const p = await pose(f).catch(() => null);
        if (p && p.waving && p.handAnim === "mg-wave") {
          backAgain = true;
          break;
        }
      }
      await page.waitForTimeout(150);
    }
    check(backAgain, "a reload brings the demonstration back");
  }
  await page.close();

  // ---- coarse pointer -----------------------------------------------------------
  console.log("touch:");
  const ctx = await browser.newContext({
    viewport: { width: 900, height: 700 },
    hasTouch: true,
    isMobile: false,
  });
  const t = await ctx.newPage();
  await t.goto(`${BASE}/`);
  await t.waitForTimeout(5200);
  const tp = await pose(coverFrame(t));
  check(!tp.tagExists, "no tag is created on a touchscreen");
  check(!tp.waving, "no demonstration wave on a touchscreen");
  await ctx.close();

  await browser.close();
  console.log(`\n${bad} failing`);
  if (bad) process.exitCode = 1;
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

