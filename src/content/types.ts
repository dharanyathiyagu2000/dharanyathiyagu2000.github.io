/* The shape every chapter's mobile content takes.
 *
 * One vocabulary, rendered once in src/mobile/Section.tsx, so adding a chapter is a data
 * job rather than a layout job. Deliberately small: a phone gets prose, lists and figures,
 * not the spread's absolute choreography.
 *
 * The order of `sections` IS the reading order. That has to be set by reading the designed
 * spread, not by walking the HTML — every chapter positions its elements absolutely, so
 * source order there is arbitrary and frequently not the order a person reads in. */

export type Section =
  | { kind: "prose"; heading?: string; paragraphs: string[] }
  | { kind: "list"; heading?: string; items: string[] }
  | { kind: "steps"; heading?: string; steps: { step: string; body: string }[] }
  | { kind: "pairs"; heading?: string; pairs: { term: string; detail: string }[] }
  | { kind: "metrics"; heading?: string; metrics: { value: string; label: string }[] }
  | { kind: "tags"; heading?: string; note?: string; tags: string[] }
  | { kind: "figure"; src: string; alt: string; caption?: string }
  /** The cover's illustrated portrait — five stacked layers that wave and blink, not a
   *  plain image, so it gets its own kind rather than being squeezed into `figure`. */
  | { kind: "portrait"; alt: string }
  /** The reply slip — a real form that posts, not a link. */
  | { kind: "reply-slip" }
  | { kind: "quote"; text: string }
  | {
      kind: "links";
      heading?: string;
      links: { label: string; href: string; note?: string }[];
    };

export type ChapterContent = {
  /** Chapter number as printed in the issue, e.g. "04". Empty for the cover/colophon. */
  no: string;
  title: string;
  kicker: string;
  standfirst?: string;
  sections: Section[];
};
