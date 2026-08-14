/* Cut a tab icon out of the cover portrait.
 *
 * There is no image tool on this machine, so Chromium does the work: load rest.png, find
 * her head by scanning the alpha channel, crop a square around it and rescale. Written as a
 * script rather than done by hand so the icon can be regenerated if the artwork changes.
 *
 * The crop is found, not hard-coded — a favicon of her whole body would be an unreadable
 * speck at 32px, and a hand-typed crop box would rot the moment the illustration moved.
 *
 * Output: public/favicon-32.png, public/favicon-180.png
 * Usage:  node tools/make-favicon.mjs */

import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:4175";
const SRC = `${BASE}/assets/wave/rest.png`;
const PAPER = "#e5d2b2";
const OUT = "d:/Portfolio/Portfolio Final/tanstack/public";

const build = async (page, size) =>
  page.evaluate(
    async ([src, size, paper]) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = src;
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });

      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, w, h).data;
      const alphaAt = (x, y) => data[(y * w + x) * 4 + 3];

      // Top of her head: the first row carrying a real run of opaque pixels. A handful of
      // stray pixels would otherwise pick up an antialiased wisp of hair.
      let headTop = 0;
      for (let y = 0; y < h; y++) {
        let run = 0;
        for (let x = 0; x < w; x++) if (alphaAt(x, y) > 60) run++;
        if (run > 8) {
          headTop = y;
          break;
        }
      }

      // Her head's width, measured over the band just below the crown.
      let minX = w;
      let maxX = 0;
      for (let y = headTop; y < Math.min(h, headTop + Math.round(h * 0.1)); y++) {
        for (let x = 0; x < w; x++) {
          if (alphaAt(x, y) > 60) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
          }
        }
      }
      const headW = Math.max(1, maxX - minX);
      const cx = (minX + maxX) / 2;

      // A square about twice the head's width: head, shoulders, a little air above.
      const side = Math.min(Math.min(w, h), Math.round(headW * 2.1));
      const sx = Math.max(0, Math.min(w - side, Math.round(cx - side / 2)));
      const sy = Math.max(0, Math.round(headTop - side * 0.13));

      const out = document.createElement("canvas");
      out.width = size;
      out.height = size;
      const octx = out.getContext("2d");
      // Paper behind her: a transparent icon disappears into a dark tab strip.
      octx.fillStyle = paper;
      octx.fillRect(0, 0, size, size);
      octx.imageSmoothingQuality = "high";
      octx.drawImage(c, sx, sy, side, side, 0, 0, size, size);

      // How much of the icon is actually her, as a sanity check on the crop.
      const px = octx.getImageData(0, 0, size, size).data;
      let ink = 0;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i] < 200 || px[i + 1] < 180 || px[i + 2] < 150) ink++;
      }

      return {
        dataUrl: out.toDataURL("image/png"),
        crop: { sx, sy, side, headTop, headW, imageW: w, imageH: h },
        inkFraction: +(ink / (size * size)).toFixed(3),
      };
    },
    [SRC, size, PAPER],
  );

const run = async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  // Same origin as the image, so the canvas is not tainted and toDataURL works.
  await page.goto(`${BASE}/`);

  for (const size of [32, 180]) {
    const r = await build(page, size).catch((e) => {
      console.error("failed:", e.message);
      return null;
    });
    if (!r) break;
    const file = `${OUT}/favicon-${size}.png`;
    writeFileSync(file, Buffer.from(r.dataUrl.split(",")[1], "base64"));
    console.log(
      `favicon-${size}.png  crop ${r.crop.side}px at (${r.crop.sx},${r.crop.sy}) ` +
        `of ${r.crop.imageW}x${r.crop.imageH}  head top ${r.crop.headTop} width ${r.crop.headW}  ` +
        `ink ${(r.inkFraction * 100).toFixed(1)}%`,
    );
  }

  await browser.close();
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
