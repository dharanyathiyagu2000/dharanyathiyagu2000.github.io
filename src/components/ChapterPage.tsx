import { useEffect, useRef } from "react";

/**
 * A chapter is a self-contained page: fixed spreads, its own animation clock, and a
 * page-turn engine that renders the next chapter offscreen before turning onto it.
 * The route mounts that page as-is.
 *
 * The URL is kept in step by writing history directly rather than routing: asking
 * the router to navigate would remount this component, tearing down the very frame
 * the turn just promoted — the reader would see the turn finish and then the page
 * reload underneath it.
 */
export function ChapterPage({ page }: { page: string }) {
  const ref = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;

    let last = "";
    const write = (file: string) => {
      // Only ever act on a real chapter. A freshly created iframe reports about:blank
      // until its first document lands, and writing that to the address bar sends the
      // router to a route that does not exist — which renders nothing at all.
      if (!file || !file.endsWith(".html") || file === last) return;
      last = file;
      const name = file.replace(/\.html$/, "");
      const path = !name || name === "index" ? "/" : "/" + name;
      if (path !== window.location.pathname) {
        window.history.replaceState({}, "", path);
      }
    };

    // a chapter reached by a page turn: the engine says so the moment it promotes
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data as { source?: string; chapter?: string } | null;
      if (!data || data.source !== "page-turn" || !data.chapter) return;
      write(data.chapter.split("/").pop() ?? "");
    };

    // a chapter reached by a plain navigation inside the frame — the engine's fallback
    // path, and the first paint — announces itself by loading
    const onLoad = () => {
      const win = frame.contentWindow;
      if (!win) return;
      let path = "";
      try {
        path = win.location.pathname;
      } catch {
        return; /* a cross-origin frame has nothing to tell us */
      }
      if (!path.startsWith("/chapters/")) return;
      write(path.split("/").pop() ?? "");
    };

    window.addEventListener("message", onMessage);
    frame.addEventListener("load", onLoad);
    return () => {
      window.removeEventListener("message", onMessage);
      frame.removeEventListener("load", onLoad);
    };
  }, []);

  return (
    <iframe
      ref={ref}
      title={page}
      src={`/chapters/${page}.html`}
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        border: 0,
        background: "#17110d",
      }}
    />
  );
}
