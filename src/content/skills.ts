import { SHELVES, TOTAL_ENTRIES } from "@/chapters/skills/skills.data";
import type { ChapterContent } from "./types";

/* The Toolkit, as a scroll.
 *
 * Derived from the same SHELVES array the designed spread uses, so the two editions cannot
 * disagree about what is on a shelf. The spread's whole interaction — a nine-row rack on the
 * right page driving a detail drawer on the left — has no equivalent here and needs none:
 * on a phone every shelf is simply open, which is what a reader wanted from the rack anyway.
 *
 * The reading order is the shelf order, which the design states outright: "Nine shelves, in
 * the order a feature travels through them." */
export const skillsContent: ChapterContent = {
  no: "04",
  title: "The Toolkit",
  kicker: "Skills",
  standfirst: `Nine shelves, in the order a feature travels through them — ${TOTAL_ENTRIES} entries in all.`,
  sections: SHELVES.map((shelf) => ({
    kind: "tags" as const,
    heading: `${shelf.no} · ${shelf.group}`,
    note: shelf.note,
    tags: shelf.items,
  })),
};
