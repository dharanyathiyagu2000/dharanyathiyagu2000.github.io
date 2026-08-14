/* The three plain scripts the issue still loads from /public.

   sheet-fit.js and pointer-hub.js are loaded by index.html into the app document, and
   also by every chapter document that is still an iframe. page-turn.js is loaded only
   inside chapter documents; the app document declares PageTurn so it can publish the
   bridge shim that makes it the issue root. */

export {};

type SheetFitAxes = { x: number; y: number; base: number };

interface SheetFitApi {
  STRETCH: number;
  axes(W: number, H: number, vw?: number, vh?: number): SheetFitAxes;
  /** A two-axis `scale(x, y)` string. Anisotropic by design — up to STRETCH. */
  scale(W: number, H: number): string;
  /** The undistorted scale, for anything that has to stay circular. */
  ring(W: number, H: number): number;
}

interface PointerHubHandle {
  ptr: { x: number; y: number };
  fine: boolean;
  onMove(fn: (p: { x: number; y: number }) => void): () => void;
  onLeave(fn: () => void): () => void;
  destroy(): void;
}

interface PointerHubApi {
  SIZE: number;
  HOVER_SIZE: number;
  HOVER_SELECTOR: string;
  init(opts?: {
    document?: Document;
    root?: ParentNode;
    enabled?: boolean;
    light?: boolean;
  }): PointerHubHandle;
}

/** What a chapter iframe calls on its issue root. Only navigate, openCover, closeCover,
 *  preload and discard are ever reached cross-document (page-turn.js:172, 362, 453,
 *  537, 545) — the rest are stubs on the bridge. */
interface PageTurnApi {
  __issue: boolean;
  navigate(fromDoc: Document, href: string, backwards?: boolean): void;
  openCover(fromDoc: Document, sheet: HTMLElement, href: string): void;
  closeCover(fromDoc: Document, href: string): void;
  preload(href: string): unknown;
  discard(href: string): void;
  wire(root?: ParentNode): void;
  arrive(root?: ParentNode): void;
  setBlocks(doc: Document): void;
  replayEntry(doc: Document): void;
  dropCurtain(): void;
}

declare global {
  interface Window {
    /** Set by public/form-config.js, loaded by both editions. Empty until a key is pasted
     *  in, which is what makes the reply slip fall back to a mailto:. */
    ISSUE_FORM_KEY?: string;
    ISSUE_FORM_ENDPOINT?: string;
    SheetFit?: SheetFitApi;
    PointerHub?: PointerHubApi;
    PageTurn?: PageTurnApi;
  }

  /** page-turn.js marks a frame the reader is actually looking at, as opposed to one
   *  rendered offscreen for a turn. src/turn/frames.ts sets it; arrive() reads it. */
  interface HTMLIFrameElement {
    _live?: boolean;
  }
}
