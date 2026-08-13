# Change log — bug fixes 1–6

Date: 2026-08-12
Scope: correctness and cursor-latency fixes only. **No layout, sizing or visual design
was changed.** The page-size work (task 2) is deliberately not in here — it is still open
for discussion.

Line numbers below are the **post-change** numbers, so they can be opened directly.

---

## Fix 1 — the wave-back interaction never fired

**File:** `public/chapters/index.html`
**Line:** 481

```diff
- probe.src = 'assets/wave/rest.png';
+ probe.src = '/assets/wave/rest.png';
```

**Why.** The path had no leading slash, so it resolved relative to the document at
`/chapters/index.html` and requested `/chapters/assets/wave/rest.png`. Every other image
in the file is rooted (`/assets/wave/…`); this one was the odd one out.

That request does not even fail loudly. Vite's SPA fallback answers it `200 OK` with 884
bytes of `text/html` — the app shell — so the `<img>` receives a perfectly successful
response containing something it cannot decode, and fires `onerror`. Verified against the
running server:

```
GET /chapters/assets/wave/rest.png  → 200, 884 bytes, text/html   (the SPA shell)
GET /assets/wave/rest.png           → 200, 751394 bytes, image/png (the real file)
```

Only `probe.onload` is wired — there is no `onerror` handler — so the failure was
completely silent. `this._hitReady` stayed `false`, and `this._onHer()` bailed on its
first line for every call it ever received. That function is the silhouette hit-test that
decides whether the pointer is genuinely over the portrait, so `raise()` was unreachable:
**the illustration could never wave back.** The feature was fully written and simply
never reachable. The one-character path fix is all it needed.

---

## Fix 2 — four layouts per mouse move (the cursor lag)

**File:** `public/chapters/index.html`
**Lines:** 388–410 (new pointer hub), 519–523, 531–544, 564–565, 671–677 (rigs rewired)

Four independent rigs each bound their own `pointermove` on `[data-stage]`, and three of
them called `stage.getBoundingClientRect()` inside the handler:

| was at | rig | measured the stage? |
|---|---|---|
| ~495 | portrait tilt | yes |
| ~511 | spotlight / filings / loupe | yes |
| ~545 | idle-vs-live sweeps | no |
| ~643 | the crosshair cursor | yes |

`getBoundingClientRect()` forces the browser to flush pending style and layout before it
can answer. Three of those per move, on a stage carrying a scale transform and a dozen
animated layers, means the browser did the layout work **three times over** before a
single pixel of the cursor could be drawn — and it did it on the input path, where the
delay is directly visible. This was the main cause of the sluggish cursor.

**Now:** one `pointermove` on the stage. It measures the stage box **once**, caches it,
and publishes the reading in sheet coordinates as `ptr`; the cached box is dropped on
resize (`this._dropBox`, line 397) because that is the only time the stage geometry
changes. The four rigs became callbacks pushed onto `onMove` / `onLeave` and now read
the shared `ptr` instead of measuring anything.

The listener is also registered `{ passive: true }`, which tells the browser up front it
will never call `preventDefault()` and so need not wait on the handler.

**Also, lines 671–677** — the crosshair moved off `left` / `top`:

```diff
- cursor.style.left = ((e.clientX - r.left) / s) + 'px';
- cursor.style.top  = ((e.clientY - r.top) / s) + 'px';
+ cursor.style.transform = 'translate3d(' + ptr.x + 'px, ' + ptr.y + 'px, 0)';
```

`left`/`top` are layout properties: every mouse move put the element back through layout
and paint. A `translate3d` is handled on the compositor and skips both. `willChange:
'transform'` (line 672) promotes it to its own layer up front so the first move is not
the one that pays for the promotion.

Cleanup for the new resize listener added at `componentWillUnmount` (line 690).

---

## Fix 3 — full-sheet mask repaint on every frame

**Files and lines:**

| file | line |
|---|---|
| `public/chapters/index.html` | 547 (init), 608–622 |
| `public/chapters/about.html` | 603 (init), 620–638 |
| `public/chapters/work.html` | 719 (init), 737–755 |
| `public/chapters/experience.html` | 674 (init), 692–710 |
| `public/chapters/skills.html` | 421 (init), 439–457 |
| `public/chapters/contact.html` | 319 (init), 336–354 |

The rAF loop rebuilt `maskImage` from a `radial-gradient(…)` string on **every frame**,
on `[data-filings]` and `[data-hot]` — both of which cover the entire sheet or viewport:

```js
const m = 'radial-gradient(circle 400px at ' + c.x + 'px ' + c.y + 'px, …)';
filings.style.maskImage = m;
filings.style.webkitMaskImage = m;
```

Assigning `mask-image` invalidates the element's whole paint and forces the browser to
re-rasterise the gradient. Two viewport-sized overlays doing that 60 times a second was
the single heaviest item on the frame, and it competed with the cursor for the same main
thread. Worse, `c` is a lerp target — once the pointer stops, `c` keeps creeping toward
it by fractions of a pixel, so the masks kept being rebuilt for movement that is
literally invisible.

**Now** the rebuild is gated on the light having actually travelled:

```js
const lit = Math.abs(c.x - this._maskX) > 6 || Math.abs(c.y - this._maskY) > 6;
if (lit) { this._maskX = c.x; this._maskY = c.y; }
```

`backgroundPosition` still updates every frame — that is the visible parallax and it is
far cheaper. The 6px threshold is below the radius of the softest edge in either
gradient, so the stepping cannot be seen. The trackers start at `-1e9` so the first frame
always paints.

In `index.html` (617–618) `backgroundSize` moved inside the same gate for the same reason,
and its duplicated expression was hoisted into a `grain` local — it was being computed
twice per frame to build one string.

---

## Fix 4 — the cursor and loupe re-laid out 60 times a second

**Files and lines:**

| file | `sizeRings` defined | called |
|---|---|---|
| `public/chapters/about.html` | 587–602 | 613 |
| `public/chapters/work.html` | 703–718 | 730 |
| `public/chapters/experience.html` | 658–673 | 685 |
| `public/chapters/skills.html` | 405–420 | 432 |
| `public/chapters/contact.html` | 303–318 | 329 |

Inside the rAF loop, both rings had `width`, `height` **and** `margin` written every
frame:

```js
cursor.style.width  = d + 'px';
cursor.style.height = d + 'px';
cursor.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px';
```

All six are layout properties. But `d` only depends on `over` (a hover flag) and `sc`
(the window scale) — neither of which changes between frames. So this was six layout
invalidations per frame to write back values that were already there, and the cost landed
on the cursor: the one element on the page the reader is watching directly.

**Now** the writes live in `sizeRings(sc)`, which early-returns unless `sc` or `over`
actually changed. Same visual result, layout touched only on hover and on resize.

Two supporting changes in the same blocks:

- **`baseScale()` no longer reads the window each frame.** It was calling
  `window.innerWidth` / `window.innerHeight` inside the loop; those can force a layout
  flush. The value is now cached and refreshed by a `resize` handler
  (`this._rescale` — about 578, work 694, experience 649, skills 396, contact 294).
- **`translate(…)` → `translate3d(…, 0)`** for the spotlight, loupe and cursor, plus
  `willChange: 'transform'`, so all three stay on the compositor rather than repainting.
  (about 614–616, work 731–733, experience 686–688, skills 433–435, contact 330–332;
  `index.html` 605–607 for the spotlight and loupe.)

---

## Fix 5 — listeners and a hidden system cursor leaked across chapter turns

**Files and lines:**

| file | handler stored | unmount cleanup |
|---|---|---|
| `public/chapters/about.html` | 568 | 759–764 |
| `public/chapters/work.html` | 684 | 1132–1137 |
| `public/chapters/experience.html` | 639 | 1087–1092 |
| `public/chapters/skills.html` | 386 | 330–336 |
| `public/chapters/contact.html` | 284 | 412–416 |

Every spread chapter did this:

```js
window.addEventListener('pointermove', (e) => { … });   // anonymous — unremovable
document.documentElement.style.cursor = 'none';
```

Neither was undone in `componentWillUnmount`. This matters because of how the issue
navigates: `page-turn.js` promotes each chapter into a live iframe and retires the
previous one, but a reader who moves between chapters within a session accumulates these
handlers. Each surviving handler calls `show()`, which writes opacity on five elements
and re-arms a 2.6s timer — so the per-move cost grows with every chapter turned, and
compounds exactly the latency fixes 2–4 are addressing.

The hidden system cursor was the more visible half: if the custom-cursor rig ever tore
down while `cursor: none` was still on `<html>` — a reduced-motion switch, a failed
promotion — the reader was left with **no pointer at all** and a page that looks frozen.

**Now** the handler is held on `this._onPointer` and removed on unmount, the new
`this._rescale` resize handler is removed alongside it, and
`document.documentElement.style.cursor = ''` restores the pointer. `contact.html` already
restored the cursor; it gained the two `removeEventListener` calls. `skills.html` also
gained `clearTimeout(this._idleT)`, which was being left to fire into a dead component.

---

## Fix 6 — the URL sync polled every 300ms forever

**Files:** `src/components/ChapterPage.tsx` (rewritten), `public/page-turn.js` line 262

The shell kept the address bar in step with the chapter on screen by reading the iframe's
location on a `setInterval` — 300ms, for the entire life of the session, ~200 wake-ups a
minute whether or not anything had happened:

```js
const id = window.setInterval(sync, 300);
```

Polling was used because `history.pushState()` fires no event a parent document can
listen for. The fix is to stop guessing and have the engine say so:

**`public/page-turn.js` (line 262)** — in `promote()`, immediately after the `pushState`
that already ran there, the chapter is announced to the host:

```js
TOP.parent.postMessage({ source: 'page-turn', chapter: href }, TOP.location.origin);
```

Guarded by `TOP.parent !== TOP` so a directly-opened issue does not message itself, and
targeted at `TOP.location.origin` rather than `'*'` so the message is not broadcast to
whatever else might be embedding the page.

**`src/components/ChapterPage.tsx`** — the interval is gone, replaced by two events that
cover both ways a chapter can arrive:

- a `message` listener, origin-checked, for chapters reached by a page turn;
- a `load` listener on the iframe, for the first paint and for `page-turn.js`'s own
  `location.href` fallback path (used when `Element.prototype.animate` is missing or a
  promotion fails).

The `try`/`catch` around the location read is kept — it is what stops a cross-origin
frame from throwing — and both listeners are removed on unmount. Behaviour is identical
apart from being immediate rather than up to 300ms late.

### Follow-up — fix 6 caused a blank page, corrected

**File:** `src/components/ChapterPage.tsx`, lines 20–25 and 44–55

My first version of this replacement called `onLoad()` once at mount, to cover the first
paint. But a freshly created iframe reports `about:blank` until its first document lands,
so `write()` received `"blank"`, derived the route `/blank`, and called
`history.replaceState`. TanStack Router is subscribed to history, saw a URL with no
matching route, and rendered nothing — **a blank page.**

The old polling version never hit this: its first read happened 300ms in, by which time
the frame had a real document.

Two guards, either of which is sufficient, both kept because they say different things:

```js
if (!file || !file.endsWith(".html") || file === last) return;   // write()
if (!path.startsWith("/chapters/")) return;                      // onLoad()
```

and the eager `onLoad()` call at mount was dropped — the `load` event covers the first
paint on its own.

---

## Server — `npm run dev` now serves 8081

**File:** `vite.config.ts`, line 8

```diff
  plugins: [TanStackRouterVite(), react()],
+ server: { port: 8081, strictPort: true },
```

Port 8081 was only ever being set by CLI flags passed at launch, so plain `npm run dev`
started Vite on its default 5173 — and a second launch while another instance still held
8081 failed outright. The port belongs in the config, where the script already looks for
it. `strictPort` makes a clash fail loudly instead of silently drifting to another port,
which is the failure that is genuinely confusing.

---

## Verification

- `npx tsc -b` — clean, no errors. (The `tsconfig.tsbuildinfo` it produced was deleted;
  it is a build artifact, not source.)
- `node --check` over the extracted `<script type="text/x-dc">` body of all seven chapter
  files and over `page-turn.js` — all parse.
- `npm run dev` (no flags) comes up on <http://localhost:8081>.
- All seven routes answer `200`: `/`, `/about`, `/work`, `/experience`, `/skills`,
  `/contact`, `/end` — and so do all seven chapter documents under `/chapters/`.

**Not verified by automated test:** these are behavioural and timing changes in browser
code, and the project has no test suite. Fixes 2–4 should be confirmed by eye (cursor
tracking) and, if you want the numbers, in DevTools → Performance, where the
"Recalculate Style" and "Layout" bands during a mouse move are what changed.

---

---

# Task 2 — fitting the book to the window

## The problem, in numbers

The sheets are printed at fixed sizes: **1672×941** for the cover and the colophon,
**1720×1010** for the five spreads. That is 1.78:1 and 1.70:1. A maximised browser window
is nearer **2.05:1**, because the browser's own chrome takes its bite out of the height
and none at all out of the width.

`Math.min(vw/W, vh/H)` was already scaling each sheet to touch the window on whichever
axis ran out first — so the sheet was *already* at its largest undistorted size. The dark
margin down both sides was not slack to be recovered; it is just what those two aspect
ratios mean together. Closing it requires letting the sheet out of its proportions.

## The rule — `public/sheet-fit.js` (new file)

One module, one constant. `STRETCH` is the ceiling on how far a sheet may be pushed out
of its authored proportions to reach the window edges:

```js
var STRETCH = 1.12;

function axes(W, H, vw, vh) {
  var base = Math.min(vw / W, vh / H);  // the largest undistorted fit
  var cap  = base * STRETCH;            // and the furthest it may be pushed past that
  return { x: Math.min(vw / W, cap), y: Math.min(vh / H, cap), base: base };
}
```

Three properties worth stating, because they are what make this safe:

- **Allowance is not spent unless it is needed.** A window that already matches the sheet
  gets no stretch at all — see the MacBook row below, where the cover gets 1.1%.
- **Allowance that is not enough leaves the rest as margin** rather than forcing it. The
  sheet is never cropped, so no frame rule, folio or footer is ever lost.
- **Circles outside the sheet stay circles.** The cursor ring and the loupe are sized from
  `ring()`, which returns `base` and never stretches.

### What 1.12 does at real window sizes

Sheet width as a fraction of the window, before and after:

| window | aspect | spread bars | cover bars | stretch |
|---|---|---|---|---|
| 1920×1080 maximised | 2.09 | 18.5% → **8.7%** | 15.0% → **4.7%** | 12% |
| 1920×1080 + bookmarks bar | 2.16 | 21.1% → **11.6%** | 17.6% → **7.8%** | 12% |
| 1536×864 @125% | 2.08 | 18.2% → **8.4%** | 14.6% → **4.4%** | 12% |
| 1366×768 laptop | 2.08 | 18.1% → **8.3%** | 14.5% → **4.3%** | 12% |
| MacBook 1512×982 | 1.76 | 3.1% → **0.0%** | 0.0% → **0.0%** | 3.2% / 1.1% |
| 2560×1440 | 2.00 | 14.9% → **4.7%** | 11.2% → **0.6%** | 12% |
| 3440×1440 ultrawide | 2.69 | 36.7% → **29.1%** | 33.9% → **26.0%** | 12% |

On a maximised 1080p window the spread goes from 1565px wide to 1753px, and the cover
from 1633px to 1829px.

### Tuning it

Change the one number at the top of `public/sheet-fit.js`:

- **`1.00`** — the original behaviour exactly. No stretch, margins stay.
- **`1.12`** — the default. Chosen because a 12% stretch is not readable as distortion on
  type or rules; a circular seal goes about an eighth wider than tall.
- **`1.30`** — closes the margin on essentially any desktop, at a stretch you can see if
  you look straight at a circle.
- **`1.45`+** — would fill an ultrawide, but by then the seals are visibly oval.

Nothing else needs touching — every call site reads through the module.

## Call sites rewired

There were 18 places computing this scale independently. All now go through
`SheetFit.scale()` (or `ring()`), which is what keeps the sheet and the turn overlay in
register — they had to agree, or the paper would visibly change size the instant a turn
started.

| file | what changed |
|---|---|
| all 7 chapters | `<script src="/sheet-fit.js">` added after `/support.js` in `<head>` |
| `index.html` | `fit()` |
| `end.html` | `fit()`; the lean-toward-reader frame now uses a cached `sheetScale` refreshed on resize, instead of recomputing the fit every frame |
| `about.html`, `contact.html`, `skills.html`, `work.html`, `experience.html` | `fit()`; `baseScale()`/`scaleCache` replaced by `sheetScale` (the sheet transform) + `ringScale` (undistorted, for the cursor and loupe); the per-frame `perspective(…) … scale(sc)` now appends `sheetScale` |
| `work.html`, `experience.html` | the sub-page turn overlay |
| `page-turn.js` | new `fitOf()` helper reading `TOP.SheetFit`, with the old undistorted fit as fallback; used by `navigate()` and `closeCover()` |
| `page-turn.js` `openCover()` | `sc = box.width / W` → separate `scX`/`scY` from the live sheet's box, so the lifting board picks up whatever stretch the sheet is carrying without needing to know the rule |

## Verified

- `node --check` on all seven chapter scripts, `page-turn.js` and `sheet-fit.js` — pass.
- No `Math.min(window.innerWidth…)`, `baseScale` or `scaleCache` remains anywhere except
  the deliberate fallback inside `fitOf()`.
- All seven chapters serve `200` with the include present and no leftover call sites.

**Not verified:** the turn animations themselves. The overlay scale now matches the sheet
by construction, but the five chapter turns and the two sub-page turns are worth clicking
through once to confirm nothing jumps at the moment the overlay goes up.

---

# Task 2, part two — reshaping the spreads

## Diagnosis

With `STRETCH` at 1.12 the cover looked right and the spreads still did not. The fit rule
was not at fault — **the two sheets are different shapes**:

| | size | aspect | bars at 1920×1080 |
|---|---|---|---|
| cover / colophon | 1672×941 | **1.777:1** | 4.7% |
| spreads | 1720×1010 | **1.703:1** | 8.7% |

Same 12% allowance, but the spreads start ~4% further from the window's shape, so they
end up with roughly double the margin. Chasing it with more stretch would have distorted
the cover too — the cover was already where it needed to be.

A related find: `[data-spread]` was declared **1720px** wide but held two **850px** pages —
1700px. There was a 20px strip of nothing on the right edge of every spread, inside the
drop shadow.

## The change

The spread box becomes **1796×1010 = 1.778:1** — the cover's proportion, to within a
thousandth — by adding **48px of blank paper as an outer margin on each side**. The
printed measure is untouched at 2 × 850px, and the 20px dead strip is absorbed.

No new elements were needed. `[data-spread]` is already `display: flex`, and the project
sets `box-sizing: border-box` globally, so `padding: 0 48px` on a 1796px box leaves a
1700px content box that the two pages fill exactly:

```diff
- width: 1720px; height: 1010px; flex: none; … display: flex;
+ width: 1796px; height: 1010px; padding: 0 48px; flex: none; … display: flex;
+ background: #e5d2b2;
+ background-image: linear-gradient(90deg,  rgba(70,44,20,0.2), rgba(0,0,0,0) 3.2%),
+                   linear-gradient(270deg, rgba(70,44,20,0.2), rgba(0,0,0,0) 3.2%);
+ box-shadow: inset 0 0 90px rgba(74,46,20,0.2);
```

The two gradients darken only the outermost 3.2% — 48px of 1796 — suggesting the fore
edge of the paper, mirroring the gutter shading each page already carries. The inset
shadow paints below child elements, so it shows in the margin and nowhere else.

**Nothing on the page moved.** Content is absolutely positioned inside `[data-page]`, and
the pages are unchanged at 850px.

### Result

| window | spread before | spread after | cover (for comparison) |
|---|---|---|---|
| 1920×1080 maximised | 8.7% | **4.7%** | 4.7% |
| 1536×864 @125% | 8.4% | **4.3%** | 4.4% |
| 1366×768 | 8.3% | **4.2%** | 4.3% |
| 2560×1440 | 4.7% | **0.5%** | 0.6% |

Stretch stays at 12%. The spreads now behave exactly like the cover.

## Keeping the turns in register

A turn is staged as a rebuilt copy of the sheet, so every offset in that copy had to move
with the sheet or the paper would jump the instant the overlay went up. Rather than
edit ~20 scattered literals, the geometry is now named once per turn implementation:

```js
var PAGE_W = 850, PAGE_H = 1010, EDGE = 48;
var SHEET_W = EDGE * 2 + PAGE_W * 2;   // 1796
function pageX(i) { return EDGE + i * PAGE_W; }
```

**`public/page-turn.js`** — constants and an `edges()` helper that draws the two paper
margins onto a staged sheet, added at the top of the module. Rewritten in terms of them:
`dress()`, `navigate()`'s cover, stage, page slots, `stayBase`, `stay`, `under`, `leaf`
and `spine`, and `closeCover()`'s `shrink` (which now carries the same `padding: 0 48px`
and paper background, and centres on `-SHEET_W / 2` rather than a hard-coded `-860px`).
`openCover()` needed nothing — it already derives its scale from the live sheet's
bounding box.

**`work.html` / `experience.html`** — the sub-page turn between views is a second, local
copy of the same routine. Same constants declared locally, same offsets, plus the two
margin strips on its stage.

**Copy that quotes the size.** Three places in `work.html` state the canvas dimensions as
a fact about the build — the marquee ticker, a project description line, and the
`PX SPREAD CANVAS` stat. All updated 1720 → 1796. Reword if you would rather the copy
quoted the printed measure (1700) than the sheet.

## Verified

- `node --check` on all seven chapter scripts, `page-turn.js`, `sheet-fit.js` — pass.
- No `1720` and no old `fwd ? 0 : 850` style offsets remain anywhere.
- All five spreads serve `200` with `width: 1796px; height: 1010px; padding: 0 48px`.
- Encoding re-checked after every edit: no BOM, valid UTF-8, zero mojibake in all seven.

**Not verified:** the turn animations. The staged geometry is derived from the same
constants as the sheet, so it agrees by construction, but the five chapter turns, the
cover open/close, and the two sub-page turns should be clicked through once to confirm
nothing shifts as an overlay goes up.

---

# Follow-up — cursor still lagging on the five spread chapters

## Cause

`index.html` (the cover) writes the crosshair's position **synchronously, inside the
pointermove handler** — see fix 2 earlier in this log. The five spreads never got that
treatment: they set `t.x`/`t.y` in the handler but only *read* them back inside the
`requestAnimationFrame` loop, alongside the 3D tilt, the ring sizing check and the mask
rebuilds.

That is up to one animation frame (≈16ms) of pure queuing delay before the cursor even
starts moving, and it is the one element on the page meant to track exactly — everything
else in that loop (`c`, `nc`) is *deliberately* lerped so the spotlight and tilt trail
behind the pointer. The cursor was, without meaning to, getting the same treatment as the
things designed to lag.

## Fix

**Files:** `public/chapters/about.html`, `contact.html`, `skills.html`, `work.html`,
`experience.html` — the `this._onPointer` handler and the `frame()` loop, in each.

The cursor's transform write moved out of `frame()` and into `_onPointer`, right where
`t.x`/`t.y` are set — same event, no round trip through rAF:

```diff
  this._onPointer = (e) => {
    t.x = e.clientX; t.y = e.clientY;
    n.x = (e.clientX / window.innerWidth - 0.5) * 2;
    n.y = (e.clientY / window.innerHeight - 0.5) * 2;
+   if (cursor) cursor.style.transform = 'translate3d(' + t.x + 'px, ' + t.y + 'px, 0)';
    show();
  };
```

```diff
    if (spotlight) spotlight.style.transform = 'translate3d(' + c.x + 'px, ' + c.y + 'px, 0)';
    if (loupe) loupe.style.transform = 'translate3d(' + c.x + 'px, ' + c.y + 'px, 0)';
-   if (cursor) cursor.style.transform = 'translate3d(' + t.x + 'px, ' + t.y + 'px, 0)';
```

`spotlight` and `loupe` keep reading the lerped `c`, unchanged — their trailing motion is
intentional and stays. Only the cursor mark itself moved off the animation clock.

## Verified

- `node --check` on all seven chapter scripts — pass.
- `cursor.style.transform` now appears exactly once per spread file, inside
  `_onPointer`, confirmed by line number against the edit; no occurrence remains inside
  `frame()`.
- All five spreads serve `200` with the synchronous write present.

**Not verified:** feel is subjective and this is timing, not output — worth trying by
hand. What should be different: the crosshair now moves the instant the OS delivers a
pointer event rather than waiting for the next paint, and it stays exact under load —
previously, if the loop's other work (tilt, masks) ever pushed a frame over budget, the
cursor lost time along with everything else it had no business sharing a clock with.

---

# Follow-up — cursor still lagging: the real cause was a perpetual expensive redraw

The previous fix (moving the cursor's own transform write out of the rAF loop) was
correct but incomplete. "Cursor moving slower than my actual mouse" is a symptom of the
input thread being *busy*, not just of one queued frame — and something in that loop was
keeping it busy continuously, mouse moving or not.

## Cause

`nc` is a lerp: `nc.x += (n.x - nc.x) * 0.06`. A lerp is a fraction of the *remaining*
gap, so it approaches its target asymptotically and, in floating point, essentially never
becomes exactly equal to it. `spread.style.transform` was being rewritten from `nc` **on
every animation frame, unconditionally** — not gated on the pointer having moved at all.

That would be cheap for most elements. It is not cheap here: `[data-spread]` is
1796×1010 and carries `filter: drop-shadow(0 42px 60px rgba(0,0,0,0.6))`. A drop-shadow
filter is one of the most expensive things a browser recomposites, and combining it with
a 3D `rotateY`/`rotateX` transform on an element that size forces real rasterization work,
not a free compositor-only pass. This was happening **60 times a second, forever, whether
or not the reader's mouse was moving** — a permanent background tax on the same thread
that has to process pointer events and paint the cursor. Under that load, input handling
gets delayed even though the cursor's own code path was already synchronous.

## Fix

**Files:** `about.html`, `contact.html`, `skills.html`, `work.html`, `experience.html` —
the `frame()` loop in each.

The write is now gated on the change actually being visible:

```diff
  nc.x += (n.x - nc.x) * 0.06;
  nc.y += (n.y - nc.y) * 0.06;
- if (spread) spread.style.transform = 'perspective(2600px) rotateY(' + (nc.x * tiltMax) + 'deg) rotateX(' + (-nc.y * tiltMax * 0.66) + 'deg) ' + sheetScale;
+ if (spread && (Math.abs(nc.x - this._ncX) > 0.0006 || Math.abs(nc.y - this._ncY) > 0.0006)) {
+   this._ncX = nc.x; this._ncY = nc.y;
+   spread.style.transform = 'perspective(2600px) rotateY(' + (nc.x * tiltMax) + 'deg) rotateX(' + (-nc.y * tiltMax * 0.66) + 'deg) ' + sheetScale;
+ }
```

`tiltMax` is a few degrees; `0.0006` of the `-1..1` range `nc` moves in is a few
thousandths of a degree — below what anyone can see, so the tilt still looks perfectly
continuous while the pointer is actually moving. What stops is the endless tail once it
has converged: previously that tail never ended, so the expensive redraw never ended
either. `work.html` and `experience.html` combine the gate with the existing
`!this._turning` check, so nothing is written mid-turn either. `skills.html` re-queries
`[data-spread]` inside the same gate, so the query itself is skipped too, not just the
style write.

Everything else in the loop was left alone: `spotlight` and `loupe` use `translate3d`
without a filter, which is genuinely compositor-only and cheap to repeat; the mask
rebuilds already had an equivalent gate from the earlier fix.

## Verified

- `node --check` on all seven chapter scripts — pass.
- The gate (`this._ncX`/`this._ncY`, init + read + write) appears in all five spread
  files, three times each, confirmed against the served content over HTTP.

**Not verified:** feel. What should be different this time: the tilt/filter recompute —
the heaviest single thing in that loop — now stops within a few frames of the pointer
settling, instead of running forever, so the thread has headroom for input processing
even during an idle mouse. If it still feels slow after this, the next thing worth
capturing is an actual DevTools Performance recording during a slow-feeling drag — that
will show directly what's occupying the frame instead of more guessing from source.

---

# Follow-up — matching the cover's cursor architecture, and testing before showing it

Rather than guess further, I measured. I drove real headless Chrome over the DevTools
Protocol, dispatched trusted synthetic mouse input, and recorded actual rendering-pipeline
traces — comparing candidate fixes against each other and, critically, against the cover
itself, before changing anything the user would see.

## What the measurement found

**The `filter → box-shadow` swap (theorized earlier) measurably helped, but modestly.**
Averaged over multiple interleaved trials (same Chrome instance, same synthetic drag,
alternating between variants to cancel out drift): main-thread JS time down ~17%, Commit
time down ~14%, Layerize down ~13%. Real, reproducible, but not the dominant cost.

**The bigger finding was a surprise:** tracing the cover itself, under the identical
synthetic sweep, showed *worse* raw numbers than the spread chapters already carrying the
earlier fixes — roughly 4x the main-thread busy time, with real >16ms jank spikes the
spreads didn't have. The user reports the cover as feeling right and the spreads as
feeling laggy, which is the opposite of what the raw trace says. That mismatch means the
synthetic-dispatch measurement doesn't reliably predict felt smoothness on its own — CDP's
`Input.dispatchMouseEvent` doesn't reproduce a real mouse's coalescing behavior, so
absolute numbers from it aren't a verdict. What it's still good for is A/B: comparing two
variants under the *same* synthetic load, which is what the filter/box-shadow numbers
above rest on.

**Removing the tilt-toward-cursor effect entirely** (a diagnostic-only build, not yet
applied to the real files at that point) showed a further, smaller reduction — about 12%.
Modest on its own, but it is also the one clear *structural* difference between the
spreads and the cover: the cover's stage is scaled once, at fit time, and never
re-transformed while the reader moves the mouse. The spreads were re-transforming their
entire sheet, every frame, for as long as the pointer kept moving.

## What was actually changed

**Files:** `about.html`, `contact.html`, `skills.html`, `work.html`, `experience.html`.

1. **`filter: drop-shadow(...)` → `box-shadow`, plus `will-change: transform`**, on
   `[data-spread]` itself. The sheet is a fully opaque rectangle, so a synthetic
   box-shadow renders identically to the drop-shadow filter — verified below — while
   being the cheaper of the two to recomposite.

   ```diff
   - box-shadow: inset 0 0 90px rgba(74,46,20,0.2); filter: drop-shadow(0 42px 60px rgba(0,0,0,0.6));
   + box-shadow: inset 0 0 90px rgba(74,46,20,0.2), 0 42px 60px rgba(0,0,0,0.6); will-change: transform;
   ```

2. **The tilt-toward-cursor effect removed.** The sheet's transform is now set once, by
   `fit()`, and never rewritten on the input path — structurally identical to how the
   cover's `[data-stage]` already behaved. `nc`/`n` are still computed (cheap: two lerps)
   because `nc.x` also feeds the halftone mask's radius; only the write to
   `spread.style.transform` was removed:

   ```diff
     nc.x += (n.x - nc.x) * 0.06;
     nc.y += (n.y - nc.y) * 0.06;
   - if (spread && (…epsilon gate…)) {
   -   spread.style.transform = 'perspective(2600px) rotateY(…) rotateX(…) ' + sheetScale;
   - }
     sizeRings(ringScale);
   ```

   `spreadTilt` in `data-props` is now inert — it configured a degree amount for an
   effect that no longer runs. Left in place as design-tool metadata rather than removed,
   but it has no visible effect anymore; worth pruning later if the props panel is
   revisited.

3. **A real bug this surfaced, fixed in the same pass.** `work.html` and `experience.html`
   each have a one-time "new spread arrives out of focus, then sharpens" animation on
   sub-page navigation, which set `sp.style.filter` directly to
   `'drop-shadow(0 42px 60px rgba(0,0,0,0.6)) blur(...)'`. With the shadow moved into the
   base `box-shadow`, that inline filter would have sat on top of it after the transition
   settled — the same shadow drawn twice, once by each mechanism, visibly darker/heavier
   than intended. Fixed by dropping the filter to `blur(...)` alone, since the persistent
   shadow is now the base CSS's job:

   ```diff
   - sp.style.filter = 'drop-shadow(0 42px 60px rgba(0,0,0,0.6)) blur(4px)';
   ...
   - sp.style.filter = 'drop-shadow(0 42px 60px rgba(0,0,0,0.6)) blur(0)';
   + sp.style.filter = 'blur(4px)';
   ...
   + sp.style.filter = 'blur(0)';
   ```

   A repo-wide search confirmed no other place sets this string.

## Verification, before this was shown

- Extracted and `node --check`'d all seven chapter scripts plus `page-turn.js` and
  `sheet-fit.js` against a *freshly re-extracted* copy of the current files (the first
  extraction attempt silently checked stale files from earlier in the session due to a
  Windows/Git-Bash path-translation mismatch — caught and redone correctly rather than
  reported as a false pass).
- Encoding re-verified clean on all seven: no BOM, valid UTF-8, zero mojibake.
- Drove the real dev server (not a synthetic copy) over CDP and asserted, in code, against
  `about.html`: `getComputedStyle(spread).filter === 'none'`, `boxShadow` shows exactly
  two shadows (no duplication), `willChange === 'transform'`; dispatched the mouse to
  three different points and confirmed the sheet's own `style.transform` string was
  byte-identical across all three (the tilt genuinely never fires) while the cursor
  mark's transform matched each dispatched point exactly.
- Screenshotted the result — single clean shadow, no distortion, loupe correctly
  positioned at the dispatched point, the earlier margin reshape intact.
- All scratch test infrastructure (a local static server serving before/after variants
  in-memory, headless Chrome instances) was run outside the project directory and torn
  down; nothing was left running or written into the project.

**Not verified: felt smoothness itself**, for the reason stated above — the measurement
tool that's available here doesn't reproduce real mouse input closely enough to make that
call on its own. What's been verified is that: the change is real (17%/14%/13% main-thread
reduction, consistent across trials), it removes the one structural difference from the
cover's architecture that a straightforward measurement pointed at, it introduces no
visual regression (confirmed both by computed style and by screenshot), and it did not
break anything else. If it still doesn't feel right, the honest next step is the same one
as before: a real DevTools Performance recording, in an actual browser, during a
slow-feeling drag — that's the one measurement this session's tooling can't substitute
for.

---

# One cursor for the whole issue — `public/pointer-hub.js` (new)

## Why

Two things drove this. First, the reported symptom: **the mark lags during fast movement,
on every page.** Second, the request that every chapter share one cursor, hover state and
settings.

The lag turned out to be the more interesting finding, because the cover and the spreads
were built completely differently — different DOM placement, different coordinate systems,
different handlers — and yet showed the identical symptom. The only thing they had in
common was the mechanism: **one `pointermove` listener, writing a transform.** So the
cause had to be there.

`pointermove` is **coalesced to roughly one delivery per rendered frame**, no matter how
fast the mouse actually samples (a high-polling-rate mouse reports far more often than
60Hz). The write was already synchronous — there was no queuing bug left after the earlier
fixes — but the *event* only arrives once per frame. Move fast, and the pointer covers real
screen distance between deliveries, so the mark steps rather than glides. It reads as lag
even though nothing is being delayed.

Chromium exposes `pointerrawupdate` for exactly this case (its motivating use case is
drawing tablets); it is not coalesced the same way, so the position written just before a
frame rasterises is fresher. Both listeners now run.

**What this does not fix, stated plainly:** a mark drawn by the page can never be more
current than the frame it is painted in, while the real OS pointer is composited
independently of the page entirely. Some separation during fast movement is inherent to
hiding the system cursor and drawing your own — it is the price of the effect, not a bug
left unfixed. This narrows the gap; it cannot close it.

## A regression caught before it shipped

The first version bound the *same handler* to both events. That would have run `show()` —
which re-arms a timer and writes five opacities — at raw rate, 10-15x more often than
before, putting work straight back onto the input path this exists to keep clear. Caught
while re-reading the diff, before any of it was shown. The raw listener now carries **only
the position**; all bookkeeping stays on `pointermove`, where once per frame is correct.

## The module

One file describes the mark and owns every pointer listener in the issue:

| | value |
|---|---|
| resting diameter | 30px |
| hover diameter | 52px |
| ink | `rgba(109,18,32,0.75)` |
| z-index | above every chapter's own layers |

Chapters **subscribe** rather than re-implement:

```js
this._hub = window.PointerHub.init({ root });
this._hub.onMove((p) => { /* this page's lighting rig, reading the shared position */ });
```

Three improvements fell out of consolidating:

- **Hover is delegated**, matched with `closest()` against one selector list on a document
  listener, instead of bound per element. Content that appears later is covered
  automatically — Selected Work and Field Notes both swap their entire spread between
  views, and previously any element that arrived after mount had no hover behaviour.
- **Hover tracks the hovered element, not a boolean**, so crossing between children of one
  target no longer shrinks the mark mid-hover, and stepping straight from one target to
  another adopts it without a dip.
- **`end.html` has a cursor for the first time.** It never had one, so the reader crossed
  from the issue's own crosshair back to the system arrow on the last page.

## What changed per file

| file | change |
|---|---|
| `public/pointer-hub.js` | **new** — the mark, both listeners, hover swell, teardown |
| all 7 chapters | `<script src="/pointer-hub.js">` added; `[data-cursor]` markup deleted (the hub builds it); `PointerHub.init()` called once; unmount now `this._hub.destroy()` |
| `index.html` | its stage-scoped hub replaced by a subscription that converts the hub's viewport reading into sheet coordinates for the cover's own rigs |
| 5 spreads | per-file handler, cursor sizing, `cursorBase`, `willChange` and cursor-opacity writes all removed; `sizeRings` now sizes only the loupe |
| `end.html` | gains the cursor |

`cursorSize` in the design-tool props is now inert by design — a per-chapter override is
exactly the drift this removes. Left as metadata; prune if that panel is revisited.

## Verified in a real browser, all seven pages

Drove headless Chrome over CDP against the live dev server and asserted, per page: exactly
**one** `[data-cursor]` (no duplicate from leftover markup), `position: fixed`, 30px at
rest, system cursor `none`, transform matching the dispatched point exactly, swell to
**52px** on a known interactive target, return to **30px** off it, and **zero page
errors**. All seven pass identically.

Two bugs were caught by that testing and fixed before this was shown:

1. **The mark swelled but never shrank.** My `pointerout` guard bailed when the pointer
   exited via a *child* of the hovered element — which is the normal case, since these
   targets are wrappers around spans. Rewritten to ask the only question that matters: is
   the pointer still inside the element we swelled for.
2. **A false failure in my own test**, not the code: `contact.html` reported not
   shrinking, but the probe showed its `<h1>` headline box genuinely reaches the screen
   corner the test used as its "neutral" point — the cursor was correctly staying swelled.
   The test now searches each page for a point confirmed to be over nothing interactive.

Also verified: all seven scripts plus the module parse (`node --check`, against freshly
re-extracted current files); no `cursorBase`, `data-cursor` markup or per-chapter pointer
handler remains anywhere; encoding clean on all seven (no BOM, valid UTF-8, zero
mojibake); no helper files left in the project; headless test browsers torn down without
touching the running browser.

**Not verified: whether fast movement now feels acceptable.** CDP dispatches events
one-at-a-time and bypasses the OS coalescing that causes the problem, so the synthetic
test confirms `pointerrawupdate` is supported and wired correctly but *cannot* demonstrate
the improvement — it measured 120 deliveries for both event types, exactly as dispatched.
That one needs a real mouse.

---

# Regression — Let's Build (contact) rendered unscaled, and skills stopped refitting

Reported as "the build page is completely out of proportion, bigger than the webpage
size". Reproduced and measured immediately: `contact.html`'s sheet was rendering at its
full authored **1796x1010**, overflowing a 1576x901 viewport by **220x109px**, with
`transform: ''` — the fit had never been applied at all. Every other chapter scaled
correctly.

## Cause — mine, from removing the tilt

Two chapters guarded their `fit()` against a conflict that no longer exists:

```js
contact.html:  if (!spread || fine) return;          // skip entirely on a fine pointer
skills.html:   if (!spread || this._tilted) return;  // stand down once hover rig is wired
```

Both guards were correct *at the time they were written*: the rAF loop re-wrote the
sheet's transform every frame as `perspective(...) rotateY(...) rotateX(...) scale(...)`,
so `fit()` writing its own `scale()` would have been overwritten a frame later — the loop
owned the transform, and these guards stepped out of its way.

Then I removed that per-frame tilt write (it was repainting a filtered 1796x1010 element
sixty times a second for movement too small to see). That made `fit()` the only thing
scaling the sheet — and left two chapters deliberately declining to do it.

- **contact.html** — `fine` is true on every desktop, so the fit never ran at all. Full-size
  sheet, overflowing the window. This is the reported bug.
- **skills.html** — `_tilted` is set when the hover rig wires up, just after the first
  `fit()`. Initial paint looked right, so this hid: what broke was every *subsequent*
  call, meaning the sheet never resized again once the window changed.

## Fix

Both guards reduced to `if (!spread) return;`, with a comment recording why the extra
condition existed and why it stopped being true — so the next person to read it doesn't
reintroduce it.

## Verified

Measured every chapter at load **and after a window resize** (the resize case is what
would have caught skills the first time, and is now part of the check):

| chapter | at load | after resize to 1200x780 |
|---|---|---|
| index, about, contact, skills, work, experience, end | FITS, 0px overflow | FITS |

Also: `node --check` on both edited files, encoding clean on all seven, every remaining
`fit()` guard reviewed across the set, and a screenshot of contact confirming the full
spread renders with nothing cut off.

**What I should have done:** when I removed the tilt write, I checked that the *frame loop*
no longer needed the transform — but not who else had been depending on the loop owning
it. A grep of every `fit()` guard at that moment would have shown both of these. That check
is now in the verification pass rather than left to notice later.

---

# The whole cursor is now one thing — hub owns the light too

The crosshair had already been unified. Measured across all seven chapters, every setting
reported identical: size, hover swell 30→52px, colour, radius, z-index, structure, system
cursor hidden, one mark per document, surviving page turns without duplicating.

But the colophon's cursor still *looked* different, and it was: **the crosshair never
travelled alone.** Each chapter surrounded it with a spotlight, a halftone loupe and two
blended grain layers — and those had never been consolidated:

| | spotlight | loupe | halftone | warm layer |
|---|---|---|---|---|
| cover | ✓ (own values, own idle drift) | ✓ | ✓ | **missing** |
| 5 spreads | ✓ | ✓ | ✓ | ✓ |
| **colophon** | **none** | **none** | **none** | **none** |

Five copies of the same rig, each with its own opacities, its own follow speed and its own
rAF loop — plus one page with none at all. That is what read as a different cursor.

## What changed

`public/pointer-hub.js` now builds and drives the light as well as the mark, from one set
of numbers: `LOUPE`, `SPOT`, `HALFTONE`, `FOLLOW`, `IDLE_MS`, `MASK_STEP`. One rAF loop,
one idle timer, one hover response — carrying forward the epsilon gating proven earlier
(masks rebuild only once the light has travelled `MASK_STEP`, because a mask-image rebuild
repaints a viewport-sized overlay).

The hub also deletes any rig a chapter still has in its markup, so a page can never end up
with two spotlights stacked at different opacities.

Removed from the chapters, as now redundant:

| file | removed |
|---|---|
| `about`, `contact`, `skills`, `work`, `experience` | the entire lighting block — element lookups, `show()`, the rAF loop, ring sizing, hover-intensity wiring (~6.3KB each) |
| `index` | its own spotlight/loupe/halftone driving, including the cover-specific brighter spotlight, the loupe that hid while the portrait waved, and the slow idle drift |
| all 6 | the `[data-spotlight]`, `[data-loupe]`, `[data-filings]`, `[data-hot]` markup |
| `work`, `experience`, `skills` | leftover `_setOver` handlers writing to `[data-hot]`, which would have fought the hub |

Kept, because it is genuinely cover-specific and not part of the cursor: the portrait's
tilt toward the pointer, its sheen and shadow, the drifting register marks, the press run.

Chapter sizes fell accordingly — `contact` 39.2KB → 30.8KB, `skills` 53.9KB → 45.2KB,
`about` 72.1KB → 63.7KB.

## Verified on all seven

Each page now reports exactly **one** of every layer, with identical values:

```
cursor 1  spotlight 1  loupe 1  filings 1  hot 1
loupeSize 68px   loupeOpacity 0.55   spotOpacity 0.8
```

`index` was the last holdout — it had been reporting `0.85` / `0` because its own code was
still driving the hub's elements. Now byte-identical to the rest.

Also verified: all seven scripts plus the module parse; encoding clean (no BOM, valid
UTF-8, zero mojibake); a real page turn still leaves exactly one crosshair (the outgoing
iframe is retired and its hub goes with it); screenshots confirm the colophon now shows the
crosshair with its loupe and glow, and the cover renders unchanged — portrait, layout and
all. Headless test browsers torn down; nothing left in the project.

**Not verified:** whether the cover reads as *better* without its idle drift. That
wandering spotlight was a deliberate cover-only flourish, and uniformity cost it. Say the
word and it can come back as a hub option that any page can opt into — the point of having
one module is that it would then be available everywhere, not just on one page.

---

# Three cursor faults: lens trailing, real arrow showing through, and the frame tax

## 1. The real system cursor was visible — a genuine bug, now proven

The hub hid the cursor with `documentElement.style.cursor = 'none'`. **That does not hide
it.** `cursor` inherits, but any element setting its own value wins: links and buttons
resolve to `pointer`, form fields to `text`, and several chapters set `cursor: pointer`
inline on their rows. So the real arrow reappeared over exactly the things a reader aims
at — riding alongside the crosshair.

Measured by toggling the fix off at runtime and counting every element whose resolved
cursor is not `none`:

| page | with the fix | without it |
|---|---|---|
| index | none | `auto` ×209, `pointer` ×40 |
| contact | none | `auto` ×120, `pointer` ×19, `text` ×4, `default` ×4 |
| work | none | `auto` ×103, `pointer` ×71 |
| end | none | `auto` ×91, `pointer` ×13 |

Fixed with an injected stylesheet — `*, *::before, *::after { cursor: none !important }` —
because an `!important` author rule is the only thing that beats an inline style. Removed
again on teardown, so leaving a chapter always restores the real pointer.

## 2. The lens trailed the crosshair instead of sitting in it

The loupe was lerped along with the spotlight (`FOLLOW = 0.18`), so it swam behind the
mark — two things at the pointer, never quite in the same place. It is part of the mark,
not part of the light. Both transforms are now written in `place()`, from the same
reading, in the same event: they cannot come apart. Both are plain composited transforms,
so writing them per event costs no layout and no repaint.

## 3. The frame tax behind "slower than the actual cursor"

The remaining drag was the diffuse layers. The spotlight is a 1000px `soft-light` layer
and the two grain sheets are viewport-sized `multiply` layers — and **a blended layer
cannot be moved on the compositor alone.** The browser has to re-blend it against
everything beneath it, so touching any of them once per frame meant a full-viewport
recomposite sixty times a second, competing with the very frames the crosshair needed.

The rAF loop now carries *only* those layers, gated on the pointer having actually
travelled `MASK_STEP` (6px) — collapsing a per-frame recomposite to a handful per gesture.
Nothing is lost visually: a 6px step in a 1000px glow, or in a gradient mask whose softest
edge is far wider than that, cannot be seen. The spotlight gained
`transition: transform .1s linear` so the stepping is eased rather than jumped.

The split is now clean: **what the reader watches is written on the input event; only the
expensive ambience is batched.**

## Verified on all seven, as asked

A single pass per chapter asserting all three fixes at once:

```
PASS  index       together=y tracks=y sysCursorHidden=y layers=1each
PASS  about       together=y tracks=y sysCursorHidden=y layers=1each
PASS  contact     together=y tracks=y sysCursorHidden=y layers=1each
PASS  skills      together=y tracks=y sysCursorHidden=y layers=1each
PASS  work        together=y tracks=y sysCursorHidden=y layers=1each
PASS  experience  together=y tracks=y sysCursorHidden=y layers=1each
PASS  end         together=y tracks=y sysCursorHidden=y layers=1each
```

- **together** — crosshair and loupe at the identical point, checked at three positions.
- **tracks** — mark exactly on the dispatched point, at each of those positions.
- **sysCursorHidden** — a brute sweep over *every element* on the page, not a sample.
- **layers** — one each of cursor, spotlight, loupe, filings, hot.
- Plus: no page errors anywhere, one crosshair before and after a real page turn,
  encoding clean on all seven, module parses.

My test reported a false FAIL twice before this and I fixed the test, not the code, both
times: first comparing `0` against the browser's normalised `0px`, then a regex reading
the `3` in `translate3d` as the first coordinate. Worth recording because in both cases
the code was already correct — a test that fails for its own reasons is as misleading as
one that passes for them.

**Not verified:** whether it now *feels* smooth to a real hand. The frame-latency ceiling
from the earlier note still stands — a mark drawn by the page cannot be more current than
the frame it is painted in. What changed is that the page is no longer spending that frame
re-blending three viewport-sized layers.

---

# Page turns — attempted, then REVERTED at the user's request

> **Status: reverted.** Everything described in this section was undone. `page-turn.js`,
> `work.html` and `experience.html` are back to exactly what they were before, verified by
> marker check, syntax check and by the turn behaving as it did originally. The section is
> kept only as a record of what was tried and what was learned about the code — none of it
> is in the project now.

Reported as: content overlapping during a turn, and a blink/flicker; the turn should read
like a real page turning, with the new page arriving smoothly.

## What was actually happening

Recorded the turn as a screencast — frames pushed by the browser, so the timeline is real
rather than distorted by capture cost — and the fault is unmistakable. At 2522ms into an
about → experience turn, **the entire spread is blank**: both halves bare paper, no ink
anywhere, held for roughly half a second before the new chapter's content trickles back.

The cause was in how the turn was staged. Three of its four surfaces were built by cloning
the **outgoing** pages and stripping the content out of them:

```js
stayBase.appendChild(bare(clone(pages[fwd ? 0 : 1])));  // blank
under.appendChild(bare(clone(pages[fwd ? 1 : 0])));     // blank
var back = face(bare(clone(pages[fwd ? 0 : 1])), true); // blank
```

So the leaf turned onto blank stock, the outgoing ink faded out at 50–72% of the turn, and
from then until the overlay cleared nothing was printed anywhere — then the real chapter
appeared and re-ran its own reveal. A book does not do this: the page under the leaf is
already printed, and the leaf's underside carries the next page's ink.

The sub-page turns in Field Notes and Selected Work had the identical flaw, stripping
content the same way through `dress(n)` with no `keep`.

## The change

**`public/page-turn.js`** — `preload()` now hangs the resolved document on the promise
(`__doc`) so a turn can ask "is the destination inked yet?" **synchronously**, in the
click. A turn cannot await anything without the gesture feeling detached, and the answer is
almost always yes because rendering starts on hover.

- the page revealed under the leaf is the real next page, printed
- the leaf's underside is the real next page, printed
- the outgoing half **keeps its ink** and is cut at 96%, under the leaf where the cut
  cannot be seen, instead of fading out across the middle of the turn
- a new `settle()` staggers the revealed page's blocks so it arrives rather than simply
  being there — run on the clone inside the overlay, never on the live document
- `promote()` takes an `inked` flag and skips `setBlocks()` when the turn already revealed
  the content, so it does not vanish and re-enter after landing

**`work.html` / `experience.html`** — the same four corrections in their sub-page turns,
plus removal of the now-dead `blocks` collection that was gathered on every turn and no
longer used.

One thing I got wrong on the way and caught by re-recording: I first gave the *backing*
layer under the outgoing half the new chapter's content, and it bled straight through —
two chapters printed on top of each other, exactly the overlap being complained about.
That layer is never seen, so it went back to bare stock.

## Verified

Built a detector that samples every frame in-page and judges the two faults directly:
**blank** (no headline visible anywhere) and **overlap** (outgoing and incoming ink legible
in the same screen space). Two earlier versions of it were wrong and were fixed rather than
trusted:

- it only looked at the host document, so every post-turn frame read as blank — the content
  lives in a promoted iframe; it now walks same-origin frames
- it counted any two headlines as overlap, but a spread carries many at once, and
  old-on-left with new-on-right is what a half-turned book *looks* like; it now requires
  the boxes to actually intersect
- it had no notion of occlusion, so the leaf lying opaquely over the outgoing half read as
  overlap; it now hit-tests each headline's centre through the frame tree

| turn | blank | overlap |
|---|---|---|
| about → experience | 0 | 0 |
| experience → work | 0 | 0 |
| work → skills | 0 | 0 |
| skills → contact | 0 | 0 |
| Field Notes sub-page | 0 | 0 |
| Selected Work sub-page | 0 | 0 |

Plus: all seven chapter scripts and `page-turn.js` parse; the cursor work still passes on
all seven; every sheet still fits at load and after a resize; encoding clean.

**Out of scope, as agreed:** contact → end. The colophon is a single sheet (`data-stage`,
not `data-spread`), so `dest()` finds no pages and correctly falls back to the previous
behaviour there. It also tags no `data-head`, so the detector cannot measure it and reports
a false "blank" — a limit of the test, not a fault in the page.

## Reverted

The user judged the result not good and asked for it to be undone. All of the above was
reverted:

| file | restored |
|---|---|
| `page-turn.js` | `settle()` removed; `preload()`'s `give()` back to its one-liner; `stayBase`/`under`/leaf-underside back to `bare(clone(...))`; `stay` back to fading at 50–72%; `promote()` back to five parameters and always calling `setBlocks()` |
| `work.html`, `experience.html` | `under` and the leaf underside back to stripped; `stay` fade restored; the `blocks` collection and its post-landing staggered reveal restored |

Confirmed by: every original marker present again and none of the new identifiers
(`settle(`, `__doc`, `inked`, `dest(`, `offset: 0.96`) remaining; all seven chapter scripts
and `page-turn.js` parse; encoding clean; the turns measurably behave as they did before
(the blank window is back, which is the original design); and the cursor and sizing work
from earlier still pass on all seven pages.

**What is worth keeping from the attempt** — the diagnosis, not the code. The blank spread
is real and measurable: three of the turn's four surfaces are built by cloning the outgoing
pages and stripping them (`bare(...)`), so the leaf turns onto blank stock while the
outgoing ink fades at 50–72%, leaving nothing printed until the overlay clears. Any future
attempt should start there — and should probably change less at once than I did.

---

# The full-page flash after a chapter turn

Reported after the revert, and much more specific: turning from The Origin to Field Notes
gives a **full-page flicker once the turn has finished**, then the content appears. The
sub-page turns do not do this.

## Ruling out the obvious answer first

The tempting explanation is the blank spread — the turn lands on bare paper and the new
page sets itself. But measuring both turns frame by frame (PNG screencast decoded with a
small reader built on Node's `zlib`, giving real per-frame brightness) shows they are
near-identical, and the sub-page turn is if anything **blanker**:

| | brightness at rest | peak (emptiest) |
|---|---|---|
| chapter turn | 189 | **206.6** |
| sub-page turn | 189.6 | **213.6** |

Both take about the same time to fill in. So the blank window is NOT what separates them —
the page the user calls smooth has more of it. Chasing that would have been the wrong fix,
and is what the reverted attempt did.

## The actual cause

What the chapter turn does and the sub-page turn does not is **swap documents**. In
`promote()`, the moment the incoming frame was made visible, the outgoing one was pulled
out of the layout in the same breath:

```js
r.frame.style.opacity = '1';        // incoming frame revealed
…
if (!prev) own.style.display = 'none';   // outgoing spread removed from layout
```

`own` is the host's whole `[data-fitwrap]`. Removing it happens **while the overlay is
still dissolving**, and the frame that replaces it has just been switched from `opacity: 0`
— a state in which a browser need not have rasterised it at all. For one frame the old
document is gone and the new one has not painted, so the entire viewport falls through to
the page background. That is the flash, and it is worst on the **first** turn, which is
exactly the one reported: there is no previous frame to retire, so it is the reader's own
spread being pulled away.

A one-frame flash also explains why it never showed up in earlier captures — the PNG
screencast only managed about 5fps.

## The fix

Two small changes in `promote()`, both about ordering rather than appearance:

1. **Retirement is deferred.** The old frame / host spread is now taken out inside
   `finish()`, once the overlay has been removed — collected in a `retire` closure and run
   exactly once. Nothing is visible in the meantime: the promoted frame sits above it.
2. **Two frames before the dissolve, not one.** The first gives the newly revealed frame a
   beat to rasterise, the second starts the fade, so the overlay can never uncover a frame
   that has not painted. The cleanup timeout moved 240ms → 300ms to match.

Also folded in while here: `setBlocks()` was handing the inline `opacity` back (`b.style
.opacity = ''`) *before* its animation could hold the block down, so every block was fully
opaque again for a frame. It now keeps the zero, animates with `fill: 'both'`, and restores
the inline style only when the animation finishes. And the call was moved to *before* the
frame is shown, so the incoming page is already in its start state rather than being shown
fully inked and then pulled back.

## Verified

The ordering change is directly observable, and is the proof this landed:

| | before | after |
|---|---|---|
| iframe shown | 1230ms | 1258ms |
| **host spread removed** | **1230ms — same instant, overlay still opaque** | **1641ms — after the overlay is gone** |
| overlay removed | 1486ms | 1641ms |

No regressions: no overlap on any turn; the chapter turns' blank window is now **3–8
frames (135–219ms)** against the sub-page benchmark's **49–51 (1423–1457ms)**, so on that
axis they are better than the turn being used as the standard. All seven chapter scripts
and `page-turn.js` parse; encoding clean; the cursor work passes on all seven; and a real
turn through the app still lands with exactly one crosshair and the URL updated.

**Not verified:** whether the flash is gone to the eye. It was a single frame, below what
the capture available here resolves — what has been proved is that the ordering which
*caused* it no longer happens.

---

# Incident — encoding damage during this task, repaired

While adding the `<script>` include to all seven chapters I used a PowerShell loop with
`Get-Content -Raw` / `Set-Content`. **Windows PowerShell 5.1 decodes with the system ANSI
codepage unless told otherwise**, so every non-ASCII character was read as CP1252 and
written back as UTF-8 — double-encoding it. `·` became `Â·`, and so on, in six files:
about (30 hits), contact (12), end (5), experience (35), skills (8), work (77). A UTF-8
BOM was added as well. `index.html` escaped only because it was open in the editor and
the write failed on a file lock.

Repaired by reversing the transform exactly — strip BOM, decode UTF-8, re-encode CP1252,
write the raw bytes — with two guards before anything was written: the result had to
decode as strict UTF-8, and re-applying the corruption had to reproduce the damaged bytes
byte for byte. Both held for all six files.

Confirmed afterwards: no BOM, valid strict UTF-8, zero mojibake matches, `·` and the rest
restored, and every file exactly **+38 bytes** against its pre-incident size — the length
of the one intended `<script>` line and nothing else.

There is no git in this project, so there was no backup to fall back on. Every subsequent
edit in this task was made with the editing tools rather than shell rewrites.
