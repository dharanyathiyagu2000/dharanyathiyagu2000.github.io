import { chapters, profile } from "./issue";
import type { ChapterContent } from "./types";

/* The cover, as a landing page.
 *
 * On the designed edition this is a single 1672x941 sheet: a 212px masthead, an illustrated
 * portrait that tilts toward the cursor and waves when you find her, price bars, a barcode,
 * a starburst badge. None of that furniture travels — a phone gets the masthead, the claim,
 * and above all the contents, because on this route the contents list IS the navigation.
 *
 * The chapter list is generated from `chapters` rather than retyped, so it cannot fall out
 * of step with the issue's running order. */
export const coverContent: ChapterContent = {
  no: "",
  title: profile.name,
  kicker: "The Build Issue · Issue 01 / 2026",
  standfirst: `${profile.role} — a portfolio in five chapters.`,
  sections: [
    {
      kind: "portrait",
      alt: "Illustrated portrait of Dharanya Thiyagarajan in an oxblood suit",
    },
    { kind: "quote", text: `"${profile.quote}"` },
    {
      kind: "links",
      heading: "Contents",
      links: chapters.map((c) => ({
        label: `${c.no} · ${c.title}`,
        href: c.to,
        note: c.kicker,
      })),
    },
    {
      kind: "metrics",
      metrics: [
        { value: "5", label: "Chapters" },
        { value: "4+", label: "Years building" },
      ],
    },
    {
      kind: "prose",
      heading: "Engineering ideas",
      paragraphs: [
        "Turning complex requirements into clear, reliable products.",
        "Designing reliable digital products.",
      ],
    },
    {
      kind: "prose",
      heading: "Into impact",
      paragraphs: [
        "Thoughtful engineering with measurable outcomes.",
        "Curious by nature. Precise by practice.",
      ],
    },
    {
      kind: "pairs",
      heading: "From complexity to clarity",
      pairs: [
        { term: "Product thinking", detail: "Engineering depth" },
        { term: "Systems · Stories · Solutions", detail: "Built to learn, ready to evolve" },
      ],
    },
    {
      kind: "tags",
      heading: "The beat",
      tags: ["Full-stack", "Cloud", "Machine learning", "3D"],
    },
    { kind: "prose", paragraphs: ["Gothenburg · 2026"] },
  ],
};
