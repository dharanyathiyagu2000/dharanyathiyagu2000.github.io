import type { ChapterContent } from "./types";

/* The colophon — the back cover, and the only chapter with no number.
 *
 * The designed version is a single 1672x941 sheet rather than a spread: a wax seal reading
 * THE END, a hand-drawn signature flourish, and a press run that counts itself out. The
 * seal and the flourish are pure decoration and do not travel; the press run does, as the
 * figure it settles on. end.html:188-196 counts to exactly 1 — "the press run: one copy,
 * counted out" — which is also what its reduced-motion branch prints, so a static 1 is
 * faithful rather than a guess. */
export const endContent: ChapterContent = {
  no: "",
  title: "Thanks for reading",
  kicker: "End matter · Issue 01",
  standfirst:
    "Five chapters, four years and one long argument that reliability is a feature. The issue closes here. The next build is already on the bench.",
  sections: [
    {
      kind: "prose",
      heading: "Colophon",
      paragraphs: [
        "Set in Anton, Oswald, EB Garamond and IBM Plex Mono. Composed as a magazine rather than a website: fixed spreads, real page turns, paper that catches the light. Written, designed and built by Dharanya Thiyagarajan.",
      ],
    },
    {
      kind: "metrics",
      metrics: [{ value: "1", label: "Copy printed · this one is yours" }],
    },
    {
      kind: "links",
      heading: "Still here? Write in",
      links: [
        {
          label: "dharanyathiyagarajan@gmail.com",
          href: "mailto:dharanyathiyagarajan@gmail.com",
        },
        {
          label: "linkedin.com/in/dharanyathiyagarajan",
          href: "https://linkedin.com/in/dharanyathiyagarajan",
        },
        {
          label: "github.com/dharanyathiyagu2000",
          href: "https://github.com/dharanyathiyagu2000",
        },
      ],
    },
    {
      kind: "prose",
      paragraphs: ["Editor, engineer and sole printer."],
    },
  ],
};
