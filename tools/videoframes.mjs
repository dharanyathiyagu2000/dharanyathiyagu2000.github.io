/* Throwaway: pull still frames out of a screen recording.

   ffmpeg is not installed here, so this decodes the video with the user's real Chrome
   (channel: 'chrome' — the bundled Chromium lacks the H.264 codec Windows screen
   recordings use) and draws frames to a canvas. The file is served over http rather than
   opened as file:// so the canvas is not tainted and toDataURL works. */

import { chromium } from "playwright";
import { createServer } from "node:http";
import { createReadStream, statSync, writeFileSync, mkdirSync } from "node:fs";
import { PNG } from "pngjs";
import { basename, dirname } from "node:path";

const VIDEO = process.env.VIDEO;
const OUT = process.env.OUT ?? ".frames";
const COUNT = Number(process.env.COUNT ?? 36);
const FROM = process.env.FROM ? Number(process.env.FROM) : null;
const TO = process.env.TO ? Number(process.env.TO) : null;
const PORT = 4180;

if (!VIDEO) {
  console.error("set VIDEO=<path to .mp4>");
  process.exit(1);
}

const name = basename(VIDEO);
const dir = dirname(VIDEO);

const PAGE = `<!doctype html><meta charset=utf-8>
<body style="margin:0;background:#000">
<video id=v src="/${encodeURIComponent(name)}" preload=auto muted playsinline></video>
<script>
  window.ready = new Promise(r => {
    const v = document.getElementById('v');
    if (v.readyState >= 1) r(v.duration);
    else v.addEventListener('loadedmetadata', () => r(v.duration), { once: true });
  });
  window.grab = (t) => new Promise((res, rej) => {
    const v = document.getElementById('v');
    const onSeek = () => {
      try {
        const c = document.createElement('canvas');
        const scale = Math.min(1, 1000 / v.videoWidth);
        c.width = Math.round(v.videoWidth * scale);
        c.height = Math.round(v.videoHeight * scale);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        res(c.toDataURL('image/png'));
      } catch (e) { rej(String(e)); }
    };
    v.addEventListener('seeked', onSeek, { once: true });
    v.currentTime = t;
  });
</script>`;

const server = createServer((req, res) => {
  const url = decodeURIComponent((req.url || "").split("?")[0]);
  if (url === "/" || url === "/index.html") {
    res.writeHead(200, { "content-type": "text/html" });
    return res.end(PAGE);
  }
  const file = `${dir}/${url.slice(1)}`;
  let st;
  try {
    st = statSync(file);
  } catch {
    res.writeHead(404);
    return res.end();
  }
  // Range support: the video element will not seek without it.
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const start = Number(m[1] || 0);
    const end = m[2] ? Number(m[2]) : st.size - 1;
    res.writeHead(206, {
      "content-type": "video/mp4",
      "content-length": end - start + 1,
      "content-range": `bytes ${start}-${end}/${st.size}`,
      "accept-ranges": "bytes",
    });
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, {
    "content-type": "video/mp4",
    "content-length": st.size,
    "accept-ranges": "bytes",
  });
  createReadStream(file).pipe(res);
});

const run = async () => {
  mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));

  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome" });
  } catch {
    console.error("Google Chrome not available to Playwright; falling back to bundled Chromium (H.264 may fail)");
    browser = await chromium.launch();
  }
  const page = await browser.newPage();
  await page.goto(`http://localhost:${PORT}/`);

  const duration = await page.evaluate(() => window.ready);
  if (!duration || !isFinite(duration)) {
    console.error("could not read duration — the codec is probably unsupported");
    await browser.close();
    server.close();
    process.exit(1);
  }

  const from = FROM ?? 0;
  const to = TO ?? duration;
  console.log(`duration ${duration.toFixed(2)}s — sampling ${COUNT} frames from ${from.toFixed(2)}s to ${to.toFixed(2)}s`);

  /* Sampling blind misses the interesting moments — a turn is ~1.2s inside a 36s clip. So
     score every frame for how much of the PAGE AREA (below the browser chrome) is dark
     paper-less background, and report the peaks to look at. */
  const rows = [];
  for (let i = 0; i < COUNT; i++) {
    const t = from + ((to - from) * i) / (COUNT - 1 || 1);
    const data = await page.evaluate((tt) => window.grab(tt), t);
    const buf = Buffer.from(data.split(",")[1], "base64");
    const png = PNG.sync.read(buf);
    let dark = 0;
    let seen = 0;
    const top = Math.round(png.height * 0.12); // skip tab bar + address bar
    for (let y = top; y < png.height; y += 4) {
      for (let x = 0; x < png.width; x += 4) {
        const k = (png.width * y + x) << 2;
        seen++;
        // The desk gradient and the page background are both very dark and low-saturation.
        if (png.data[k] < 70 && png.data[k + 1] < 55 && png.data[k + 2] < 50) dark++;
      }
    }
    const ratio = dark / seen;
    rows.push({ i, t, ratio });
    const label = t.toFixed(2).padStart(6, "0").replace(".", "-");
    writeFileSync(
      `${OUT}/f${String(i).padStart(3, "0")}_${label}s.png`,
      buf,
    );
  }

  rows.sort((a, b) => b.ratio - a.ratio);
  console.log(`\ndarkest frames (fraction of page area that is dark):`);
  for (const r of rows.slice(0, 18)) {
    console.log(
      `  ${r.t.toFixed(2).padStart(6)}s  ${(r.ratio * 100).toFixed(1).padStart(5)}%  f${String(r.i).padStart(3, "0")}`,
    );
  }
  console.log(`\nwrote ${COUNT} frames to ${OUT}`);

  await browser.close();
  server.close();
};

run().catch((e) => {
  console.error(e);
  server.close();
  process.exit(1);
});
