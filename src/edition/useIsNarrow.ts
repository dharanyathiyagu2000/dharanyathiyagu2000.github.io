import { useEffect, useState } from "react";

/* Where the designed edition stops being readable.
 *
 * The arithmetic argues for a much higher number: the spread is a fixed 1796x1010 scaled to
 * fit, so its 17.5px body text only reaches 12px on screen above 1231px of viewport width,
 * and the 10.5px mono caption layer would need 1959px. By that measure every laptop should
 * get the plain edition.
 *
 * 900 is a judgement instead of a calculation — laptops keep the design because it still
 * works there, and phones and portrait tablets get something they can actually read. If
 * portrait tablets look shortchanged in practice, this is the one number to move. */
export const NARROW_MAX = 899;

const QUERY = `(max-width: ${NARROW_MAX}px)`;

/** Subscribed, not read once: a desktop window resize and a phone rotating both have to
 *  swap editions cleanly, and reading the query a single time on mount silently breaks
 *  both. */
export function useIsNarrow() {
  const [narrow, setNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia(QUERY).matches,
  );

  useEffect(() => {
    const mql = window.matchMedia(QUERY);
    const onChange = (e: MediaQueryListEvent) => setNarrow(e.matches);
    setNarrow(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return narrow;
}
