import { useEffect, useRef, useState } from "react";

/* The illustrated portrait, ported from the cover (index.html:155-168, 458-503, 586-602).
 *
 * It is not one image but five stacked ones: a resting pose, a raised-arm body, a separate
 * hand, and an eyelid for each pose. Waving swaps the body and turns ONLY the hand at the
 * wrist; blinking fades the eyelid belonging to whichever pose is currently showing.
 *
 * The desktop version starts a wave when the pointer is over her actual silhouette — it
 * hit-tests the alpha channel of rest.png through a canvas. On a touchscreen that never
 * fires, and a tap would leave her stuck mid-wave because no pointerleave reliably follows.
 * So here she waves on her own: shortly after arrival, and periodically after that. A tap
 * also starts one, because a portrait that waves invites you to try. */

const SRC = {
  rest: "/assets/wave/rest.png",
  lidRest: "/assets/wave/lid-rest.png",
  bodyUp: "/assets/wave/body-up.png",
  lidUp: "/assets/wave/lid-up.png",
  hand: "/assets/wave/hand.png",
};

/** How long a wave lasts, and how often one starts unprompted. */
const WAVE_MS = 2600;
const FIRST_WAVE_MS = 900;
const WAVE_EVERY_MS = 9000;

export function Portrait({ alt }: { alt: string }) {
  const [waving, setWaving] = useState(false);
  const [reduced, setReduced] = useState(true);
  /* Waving hides the resting pose and shows the raised one. Those are 734KB and 756KB, so
     on a phone connection the swap can easily happen before the raised pose has arrived —
     and she would simply disappear for a second or two. Nothing waves until both the body
     and the hand are actually decoded. */
  const [poseReady, setPoseReady] = useState(false);
  const loaded = useRef({ body: false, hand: false });
  const markLoaded = (which: "body" | "hand") => () => {
    loaded.current[which] = true;
    if (loaded.current.body && loaded.current.hand) setPoseReady(true);
  };

  /* The blink loop has to know whether she is waving so it can fade the right eyelid, but
     it must not restart every time that changes — the original keeps one chain running for
     the life of the page. A ref carries the value into the running timers. */
  const wavingRef = useRef(false);
  const restLid = useRef<HTMLImageElement>(null);
  const upLid = useRef<HTMLImageElement>(null);

  useEffect(() => {
    wavingRef.current = waving;
  }, [waving]);

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Blink — the four-step lid chain from index.html:594-601, timings unchanged.
  useEffect(() => {
    if (reduced) return;
    let next = 0;
    let a = 0;
    let b = 0;
    let c = 0;

    const lid = (v: number) => {
      const on = String(v);
      if (restLid.current) restLid.current.style.opacity = wavingRef.current ? "0" : on;
      if (upLid.current) upLid.current.style.opacity = wavingRef.current ? on : "0";
    };

    const shut = () => {
      lid(0.4);
      a = window.setTimeout(() => lid(0.82), 45);
      b = window.setTimeout(() => lid(0.45), 120);
      c = window.setTimeout(() => lid(0), 165);
      // Irregular on purpose: an evenly spaced blink reads as a machine.
      next = window.setTimeout(shut, 1500 + Math.random() * 2100);
    };

    next = window.setTimeout(shut, 1200);
    return () => [next, a, b, c].forEach(clearTimeout);
  }, [reduced]);

  // Wave — on a timer rather than on hover, since there is no hover here.
  useEffect(() => {
    if (reduced || !poseReady) return;
    let start = 0;
    let stop = 0;

    const cycle = () => {
      setWaving(true);
      stop = window.setTimeout(() => setWaving(false), WAVE_MS);
      start = window.setTimeout(cycle, WAVE_EVERY_MS);
    };

    start = window.setTimeout(cycle, FIRST_WAVE_MS);
    return () => [start, stop].forEach(clearTimeout);
  }, [reduced, poseReady]);

  const tapRef = useRef(0);
  const wave = () => {
    if (reduced || !poseReady || wavingRef.current) return;
    setWaving(true);
    window.clearTimeout(tapRef.current);
    tapRef.current = window.setTimeout(() => setWaving(false), WAVE_MS);
  };
  useEffect(() => () => window.clearTimeout(tapRef.current), []);

  return (
    <div className="m-portrait" onPointerDown={wave}>
      <div className="m-portrait-stack">
        {/* The base pose carries the alt text; every other layer is decoration on top of
            it and is hidden from assistive tech. */}
        <img
          className="m-layer"
          src={SRC.rest}
          alt={alt}
          // The one layer the reader is waiting on; the rest can follow.
          fetchPriority="high"
          style={{ opacity: waving ? 0 : 1 }}
        />
        <img ref={restLid} className="m-layer m-lid" src={SRC.lidRest} alt="" aria-hidden="true" />
        <img
          className="m-layer"
          src={SRC.bodyUp}
          alt=""
          aria-hidden="true"
          onLoad={markLoaded("body")}
          style={{ opacity: waving ? 1 : 0 }}
        />
        <img ref={upLid} className="m-layer m-lid" src={SRC.lidUp} alt="" aria-hidden="true" />
        <img
          className={`m-layer m-hand${waving ? " m-waving" : ""}`}
          src={SRC.hand}
          alt=""
          aria-hidden="true"
          onLoad={markLoaded("hand")}
          style={{ opacity: waving ? 1 : 0 }}
        />
      </div>
    </div>
  );
}
