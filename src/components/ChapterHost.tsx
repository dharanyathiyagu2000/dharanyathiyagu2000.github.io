import { useEffect, useRef, useState } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";

/**
 * The one frame the issue is read through.
 *
 * This used to live inside each route's component, which is what produced the blank
 * second after a turn. The sequence was:
 *
 *   1. page-turn.js promotes the chapter it rendered offscreen — the leaf lands on a
 *      fully inked spread and setBlocks sets it, block by block;
 *   2. promote() postMessages this document, which wrote the address bar;
 *   3. the router re-matched, React unmounted the route component, and the frame the turn
 *      had just promoted was destroyed ~28ms after it became visible;
 *   4. a fresh frame loaded the same chapter from zero, and what the reader actually
 *      watched was that second copy booting and replaying its own entry stagger.
 *
 * Measured, that cost 500-900ms of blank paper on every turn. The turn itself was never
 * at fault.
 *
 * The frame cannot simply be kept, though. issueRoot() (page-turn.js:38-44) climbs only
 * while the parent exposes PageTurn.__issue, and this document does not — so a chapter
 * frame is its own issue root and preload() builds its offscreen chapters as iframes
 * INSIDE it. Every turn nests one level deeper, and the remount is what was flattening
 * that. Blocking the remount alone would trade a visible flash for unbounded nesting.
 *
 * So the flattening stays and is hidden instead: the landed frame keeps the screen while
 * its flat replacement loads underneath, and the swap happens only once the replacement
 * has actually inked. The reader sees continuous paper.
 *
 * Living outside <Outlet/> is what makes that possible — a route change re-renders this
 * component rather than replacing it, so it still owns the outgoing frame at the moment
 * the incoming one is created.
 */

const FRAME_CSS =
  "position:fixed;inset:0;width:100%;height:100%;border:0;background:#17110d;";

/** Readiness.
 *
 *  preload()'s poll (page-turn.js:100-103) asks only whether the pages hold text, which is
 *  the right question for IT — it is choosing when a chapter is worth turning onto, and
 *  the turn covers the screen anyway. It is the wrong question here, because revealing
 *  puts this frame OVER the one the reader is currently looking at.
 *
 *  A chapter has text in the DOM from the moment the dc-runtime renders, which is before
 *  componentDidMount runs SheetFit.scale(1796, 1010) and gives the spread its transform
 *  (e.g. skills.html:291-295). Reveal in that window and the reader gets [data-fitwrap]'s
 *  bare desk gradient with no sheet on it — a dark screen, which is exactly the bug this
 *  was reported for.
 *
 *  So: text AND the sheet actually placed. */
const inked = (doc: Document | null) => {
  if (!doc) return false;

  const spread = doc.querySelector<HTMLElement>("[data-spread]");
  if (spread) {
    const pages = spread.querySelectorAll("[data-page]");
    if (pages.length < 2 || (pages[0].textContent || "").trim().length <= 20) return false;
    return !!spread.style.transform;
  }

  // The cover and colophon are single sheets, scaled the same way.
  const sheet = doc.querySelector<HTMLElement>("[data-stage]");
  if (!sheet) return false;
  if ((sheet.textContent || "").trim().length <= 20) return false;
  return !!sheet.style.transform;
};

/** Resolve once the frame's own document has had two rendering opportunities, so its
 *  first paint has happened rather than merely been scheduled. Uses the CHILD window's
 *  rAF — the parent's says nothing about whether the child has rastered. The frame is
 *  occluded at this point, not transparent, so it is still being rendered normally. */
const painted = (frame: HTMLIFrameElement) =>
  new Promise<void>((resolve) => {
    const win = frame.contentWindow;
    if (!win) return resolve();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    win.requestAnimationFrame(() => win.requestAnimationFrame(finish));
    /* Bounded, because this frame is fully covered and a browser may throttle rendering
       of an occluded frame — in which case those callbacks can be a long time coming, and
       measurably were: the hand-off intermittently stalled until the patience timeout.
       The wait is an optimisation, not a correctness requirement (the parent rAFs before
       retirement are what actually guarantee the swap is safe), so cap it and move on. */
    window.setTimeout(finish, 250);
  });

const POLL_MS = 40;
/** Past this the replacement is shown regardless. A reader stuck looking at a stale
 *  chapter is worse than a reader watching one boot. */
const PATIENCE_MS = 3000;

const chapterOf = (pathname: string) => {
  const name = pathname.replace(/^\/+|\/+$/g, "");
  return name === "" ? "index" : name;
};

/** Reading order, so a turn knows which way to swing. */
const ORDER = ["index", "about", "experience", "work", "skills", "contact", "end"];

/** If the turn never reports back, stop waiting and swap anyway — a reader stuck on the
 *  wrong chapter is far worse than one who missed an animation. */
const TURN_GIVE_UP_MS = 4000;

/** Just the three entry points the shell drives. Declared structurally rather than reusing
 *  the full PageTurn surface, so this states exactly what it depends on. */
type TurnEngine = {
  navigate(doc: Document, href: string, backwards?: boolean): void;
  openCover(doc: Document, sheet: HTMLElement, href: string, backwards?: boolean): void;
  closeCover(doc: Document, href: string): void;
};

/* Run the turn INSIDE the chapter currently on screen.
 *
 * The frame already loads page-turn.js and is same-origin, so the shell can call its engine
 * directly — no need for this document to become the issue root first. The frame then does
 * exactly what it does for a click: renders the destination offscreen, turns the leaf onto
 * it, and postMessages when it lands.
 *
 * Returns false when it cannot run, so the caller falls back to swapping immediately. */
const playTurn = (frame: HTMLIFrameElement | null, from: string | null, to: string) => {
  if (!frame || !from) return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;

  let win: (Window & { PageTurn?: TurnEngine }) | null = null;
  let doc: Document | null = null;
  try {
    win = frame.contentWindow as (Window & { PageTurn?: TurnEngine }) | null;
    doc = frame.contentDocument;
  } catch {
    return false;
  }
  if (!win?.PageTurn || !doc) return false;

  const href = `${to}.html`;
  try {
    // The cover is a board, not a leaf: it lifts on its edge rather than turning on a spine.
    if (to === "index") {
      win.PageTurn.closeCover(doc, href);
    } else if (from === "index") {
      const sheet = doc.querySelector<HTMLElement>("[data-stage]");
      if (!sheet) return false;
      win.PageTurn.openCover(doc, sheet, href);
    } else {
      win.PageTurn.navigate(doc, href, ORDER.indexOf(to) < ORDER.indexOf(from));
    }
  } catch {
    return false;
  }
  return true;
};

export function ChapterHost() {
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const want = chapterOf(pathname);

  const hostRef = useRef<HTMLDivElement>(null);
  const liveRef = useRef<HTMLIFrameElement | null>(null);
  const shownRef = useRef<string | null>(null);

  /* Telling apart the two ways the route can change.
   *
   *   ours   — a link inside a chapter was clicked, the frame ran its own turn, and the
   *            postMessage below routed us. The turn has already happened.
   *   theirs — Back, Forward, or a Link elsewhere. Nothing has animated, and cutting
   *            straight to the destination is what made history navigation feel broken
   *            even once it worked.
   *
   * `expected` records where we sent ourselves; anything else is theirs and earns a turn. */
  const expectedRef = useRef<string | null>(null);
  const turningToRef = useRef<string | null>(null);
  const [landed, setLanded] = useState(0);

  /* The address bar follows the chapter on screen: promote() postMessages this document as
     the turn lands, and we route from there.

     This used to call history.replaceState, which is why the Back button did nothing —
     replaceState overwrites the current entry instead of adding one, so after reading five
     chapters the session history still held exactly one. Going back left the issue
     entirely, or consumed a stray entry the frame had pushed onto its own history.

     router.navigate pushes a real entry, so Back returns to the previous chapter. It is
     safe to route here now only because this component lives in __root.tsx rather than
     inside a route: a route change re-renders it instead of unmounting it, which is the
     whole reason it was hoisted. Under the old arrangement this call would have destroyed
     the frame the turn had just promoted. */
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data as { source?: string; chapter?: string } | null;
      if (!data || data.source !== "page-turn" || !data.chapter) return;

      const file = data.chapter.split("/").pop() ?? "";
      if (!file.endsWith(".html")) return;
      const name = file.replace(/\.html$/, "") || "index";

      /* A turn WE started for a history navigation. The address bar is already correct —
         routing again here would push a duplicate entry and make Back need two presses.
         Just release the frame swap that was held back for the animation. */
      if (turningToRef.current === name) {
        /* Deliberately NOT cleared here. The effect re-run triggered below reads it to know
           the turn has already happened; clearing it made that pass look like a fresh
           history navigation and start a SECOND turn, which left the reader one frame
           deeper each time instead of flattening. The swap path clears it. */
        setLanded((n) => n + 1);
        return;
      }

      const path = name === "index" ? "/" : "/" + name;
      if (path !== window.location.pathname) {
        expectedRef.current = name;
        router.navigate({ to: path });
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || shownRef.current === want) return;

    const first = !liveRef.current;

    /* A route change nobody animated — Back, Forward, or a Link. Turn the page first, and
       hold the frame swap until it lands, so history navigation looks like reading rather
       than like a redirect. `landed` re-runs this effect once the turn reports in; the
       guard on turningToRef stops it starting a second turn on that pass. */
    if (!first && expectedRef.current !== want && turningToRef.current !== want) {
      if (playTurn(liveRef.current, shownRef.current, want)) {
        turningToRef.current = want;
        // If the turn goes quiet, swap anyway rather than stranding the reader.
        // Same reasoning as above: leave the marker set, or the retry re-turns.
        const bail = window.setTimeout(() => {
          if (turningToRef.current === want) setLanded((n) => n + 1);
        }, TURN_GIVE_UP_MS);
        return () => window.clearTimeout(bail);
      }
    }

    expectedRef.current = null;
    turningToRef.current = null;
    shownRef.current = want;

    const frame = document.createElement("iframe");
    frame.setAttribute("title", want);
    frame.setAttribute("data-chapter", want);
    frame.style.cssText = FRAME_CSS;
    frame.src = `/chapters/${want}.html`;

    /* Inserted BENEATH the chapter on screen, not above it, and never made transparent.
       Both frames are position:fixed inset:0, so paint order is DOM order: the outgoing
       frame stays in front and keeps the screen while this one loads behind it, and
       retiring it later exposes a frame that is already drawn.

       The obvious alternative — append on top at opacity:0 and reveal when ready — cannot
       be made safe. Revealing covers the outgoing chapter whether or not the replacement
       has rastered, and a transparent iframe may be render-throttled, so even waiting on
       its own requestAnimationFrame does not prove it painted. That is what produced the
       dark desk: [data-fitwrap]'s gradient with no sheet on it yet. Ordering removes the
       race instead of trying to win it. */
    host.insertBefore(frame, liveRef.current);

    // The first frame has nothing to wait behind, so it shows as it loads, exactly as
    // before. Mark it live: page-turn.js's arrive() will need to tell a frame the reader
    // is looking at from one rendered offscreen for a turn.
    frame._live = true;
    if (first) {
      liveRef.current = frame;
      return;
    }

    let settled = false;
    let timer: number | undefined;

    /* The hand-off is a single act: drop the frame in front. What is behind it has been
       drawn for at least a frame by then, so there is no instant with nothing on screen.
       Deliberately not cancelled on cleanup — retiring a covered frame stays correct
       whatever happens next, whereas skipping it would strand one frame per turn in the
       DOM for the life of the session. */
    const reveal = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);

      const previous = liveRef.current;
      liveRef.current = frame;

      // The child has painted; give the parent two composites of its own before dropping
      // the layer in front of it, the same beat promote() takes at page-turn.js:345-347.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (previous && previous !== frame && previous.parentNode) {
            previous.parentNode.removeChild(previous);
          }
        });
      });
    };

    const poll = () => {
      if (settled) return;
      let doc: Document | null = null;
      try {
        doc = frame.contentDocument;
      } catch {
        return reveal(); /* cross-origin: nothing to wait for */
      }
      if (!inked(doc)) {
        timer = window.setTimeout(poll, POLL_MS);
        return;
      }
      // Laid out, but not necessarily on screen yet. Give it its own paint first, or the
      // swap uncovers a spread that has not been drawn.
      painted(frame).then(() => reveal());
    };

    timer = window.setTimeout(poll, POLL_MS);
    const patience = window.setTimeout(reveal, PATIENCE_MS);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(patience);
      // StrictMode remounts this effect immediately. Anything not yet revealed is a
      // duplicate of what the re-run is about to build, so drop it and let shownRef fall
      // back so the re-run does the work.
      if (!settled) {
        if (frame.parentNode) frame.parentNode.removeChild(frame);
        shownRef.current = liveRef.current?.getAttribute("data-chapter") ?? null;
      }
    };
    // `landed` is the second trigger: a history-driven turn finished and the swap it was
    // holding back can now run.
  }, [want, landed]);

  // The id is for instrumentation: frames live here as SIBLINGS, so a nesting-depth check
  // cannot see them accumulating. tools/dimprobe.mjs counts this container's children.
  return <div id="chapter-host" ref={hostRef} style={{ position: "fixed", inset: 0 }} />;
}
