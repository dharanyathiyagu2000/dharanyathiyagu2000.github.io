import type { ChapterContent } from "./types";

/* The Origin — chapter 01.
 *
 * The designed spread carries an inline SVG of the renewal event pipeline (about.html:139-211)
 * with animated queues, workers and a throughput trace. That is a drawing, not an image, so
 * it cannot be dropped into a figure — but the number it exists to report can, and does:
 * 98.4% batch success survives as a metric rather than being lost with the diagram.
 *
 * Reading order is the spread's: who she is, the five marks, the pledge, then the record. */
export const aboutContent: ChapterContent = {
  no: "01",
  title: "The Origin",
  kicker: "Profile",
  standfirst:
    "From textile threads to TypeScript threads always learning, building and weaving ideas into impact.",
  sections: [
    {
      kind: "prose",
      paragraphs: [
        "Born in Tirupur, India’s textile capital, I grew up close to the garment industry, so you could say building things has always been woven into my story. After completing my bachelor’s degree, I spent over three years as a Full Stack Engineer at Optum, part of UnitedHealth Group, developing React, TypeScript, Node.js and API-driven features for a large healthcare insurance platform.",
        "I worked on everything from real-time analytics to reliable renewal workflows, while gradually discovering that my favorite part of engineering is learning something deeply enough to explain it simply.",
        "I’m endlessly curious, occasionally guilty of asking “why?” one too many times, and happiest when turning something complicated into a useful product, or a surprisingly understandable explanation.",
      ],
    },
    {
      kind: "steps",
      heading: "Five years, five marks",
      steps: [
        { step: "2022", body: "Joins Optum Global Solutions as an Associate Software Engineer." },
        { step: "2023", body: "Promoted to Software Engineer on SAMx Renewal." },
        { step: "2024", body: "Ships the Solaris Statistics dashboard at Optum." },
        {
          step: "2025",
          body: "Renewal pipeline hits 98%+ batch success; moves to Gothenburg.",
        },
        { step: "2026", body: "Leads five engineers at ESSDi Infotech." },
      ],
    },
    {
      kind: "quote",
      text: "“Curious enough to explore it, determined enough to build it.”",
    },
    {
      kind: "pairs",
      heading: "The particulars",
      pairs: [
        { term: "Based in", detail: "Gothenburg, Sweden" },
        { term: "Role", detail: "Software Engineer" },
        { term: "Leading", detail: "5 engineers, remote" },
        { term: "Availability", detail: "Immediate · no sponsorship required" },
      ],
    },
    {
      kind: "metrics",
      heading: "Renewal event pipeline",
      metrics: [
        { value: "98.4%", label: "Batch success" },
        { value: "4", label: "Awards at Optum" },
      ],
    },
    {
      kind: "pairs",
      heading: "Recognition · at Optum 2022–25",
      pairs: [
        { term: "Engineering excellence", detail: "Platform reliability · awarded" },
        { term: "Consumer centric", detail: "Broker-facing dashboards" },
        { term: "Innovation", detail: "Event-driven renewal pipeline" },
        { term: "Incident resolution", detail: "Repeat recognition · production" },
      ],
    },
    {
      kind: "prose",
      heading: "Education",
      paragraphs: [
        "Sastra Deemed University — B.Tech, Information and Communication Technology · CGPA 7.96 / 10 · Thanjavur, India",
      ],
    },
    {
      kind: "prose",
      heading: "Languages",
      paragraphs: ["English (fluent) · Tamil (native) · Hindi · Swedish (learning, SFI)"],
    },
    {
      kind: "pairs",
      heading: "Certified — six",
      pairs: [
        { term: "AWS Cloud Practitioner", detail: "CLF-C02 · 2026" },
        { term: "ISO 21434 / TARA — Automotive", detail: "Practical guide · Udemy" },
        { term: "Machine Learning", detail: "Stanford University on Coursera" },
        { term: "Prompt Design, Vertex AI", detail: "Google Cloud" },
        { term: "Agile Scrum Foundation", detail: "Certified practice" },
        { term: "Developing Soft Skills", detail: "NPTEL · top 5%" },
      ],
    },
    {
      kind: "tags",
      heading: "Off hours",
      tags: ["Writing", "Video editing", "Badminton", "Craft"],
    },
  ],
};
