import type { ChapterContent } from "./types";

/* Let's Build — chapter 05.
 *
 * The designed spread pairs the contact details (left page) with a printed "reply slip"
 * form (right page). The slip is carried across now that it genuinely posts rather than
 * handing the letter to a mail client that may not exist — see src/mobile/ReplySlip.tsx.
 * The tap-to-email links stay above it, because for most readers on a phone that is still
 * the fastest route.
 *
 * Reading order follows the spread: the invitation, the pledge, the details, the slip. */
export const contactContent: ChapterContent = {
  no: "05",
  title: "Let's Build",
  kicker: "Letters to the Editor",
  standfirst:
    "If you are building something that has to work on the first of the month — a platform, a pipeline, an interface people depend on — write in. Roles, collaborations and interesting problems all welcome.",
  sections: [
    { kind: "quote", text: "Always learning. Always building." },
    {
      kind: "links",
      heading: "Write in",
      links: [
        {
          label: "dharanyathiyagarajan@gmail.com",
          href: "mailto:dharanyathiyagarajan@gmail.com?subject=Let%27s%20build",
          note: "Email · replies guaranteed",
        },
        {
          label: "+46 764596458",
          href: "tel:+46764596458",
          note: "Telephone",
        },
        {
          label: "linkedin.com/in/dharanyathiyagarajan",
          href: "https://linkedin.com/in/dharanyathiyagarajan",
          note: "LinkedIn",
        },
        {
          label: "github.com/dharanyathiyagu2000",
          href: "https://github.com/dharanyathiyagu2000",
          note: "GitHub",
        },
      ],
    },
    {
      kind: "pairs",
      heading: "The particulars",
      pairs: [
        { term: "Location", detail: "Gothenburg, Sweden" },
        {
          term: "Availability",
          detail:
            "Available immediately · Eligible to work in Sweden · No sponsorship required",
        },
      ],
    },
    { kind: "reply-slip" },
  ],
};
