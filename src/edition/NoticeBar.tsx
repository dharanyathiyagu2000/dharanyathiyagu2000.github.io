import { useEffect, useState } from "react";

const KEY = "issue.notice.dismissed";

/* An invitation, not an apology.
 *
 * Deliberately NOT position:fixed. A fixed bar would eat a slice of a phone screen for the
 * whole visit, and the one thing this edition has to do well is give the reader as much
 * height as possible for reading. It scrolls away and does not come back. */
export function NoticeBar() {
  const [dismissed, setDismissed] = useState(true);

  // Read localStorage in an effect, not in useState: it throws in private-mode Safari on
  // some versions, and it must not take the first render down with it.
  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  if (dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      /* a reader who blocks storage simply sees it again next visit */
    }
  };

  return (
    <aside className="m-notice">
      <p>
        This is the plain reading edition. The issue is set as a magazine — spreads, folios
        and pages that turn — and that version wants a laptop or a desktop.
      </p>
      <button type="button" onClick={dismiss}>
        Got it
      </button>
    </aside>
  );
}
