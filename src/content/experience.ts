import type { ChapterContent, Section } from "./types";

/* Field Notes — chapter 02.
 *
 * Ported from experience.html:979-1061 `entries()`. Kept as an array and expanded into
 * sections by a single function rather than 24 hand-written section literals: the source is
 * already structured data, and generating the layout guarantees every post is presented in
 * the same order with nothing quietly missed on the third one.
 *
 * The designed chapter shows one post at a time as a two-page dossier, reached by tapping a
 * card on an index spread. There is no index here and no sub-navigation — the posts simply
 * follow one another, which is what "a scroll" means. */

type Post = {
  no: string;
  company: string;
  role: string;
  dates: string;
  place: string;
  headline: string;
  /** The index card's editorial summary — the pitch a reader sees before opening the post
   *  (experience.html:94, 116, 138). Distinct from `intro`, and easy to lose. */
  summary: string;
  intro: string;
  resp: string[];
  achv: string[];
  results: { value: string; label: string }[];
  tech: string[];
  featureTitle: string;
  featureBody: string;
  quote: string;
};

const POSTS: Post[] = [
  {
    no: "01",
    company: "ESSDi Infotech Corporation",
    role: "Lead Software Engineer — remote",
    dates: "Nov 2025 — present",
    place: "Gothenburg, Sweden",
    headline: "Leads a team of five associate software engineers.",
    summary:
      "An early-stage startup, a blank repository and five associate engineers. The current post: turning stakeholder intent into a shipped React and TypeScript product.",
    intro:
      "The newest chapter is also the widest. At ESSDi Infotech, Dharanya designs and develops a React.js and TypeScript web application for an early-stage startup, applying modern fullstack practice across both sides of the wire — while carrying the delivery of the final product herself.",
    resp: [
      "Designing and developing a React.js / TypeScript / JavaScript web application for an early-stage startup.",
      "Applying modern fullstack practices across frontend and backend.",
      "Translating feature requirements from stakeholders into actionable engineering tasks.",
      "Managing Git and GitHub version control: branching, pull requests and code review.",
      "Owning end-to-end delivery of the final product.",
    ],
    achv: [
      "Leading a team of 5 associate software engineers.",
      "Established the branching, review and delivery workflow the team runs on.",
    ],
    results: [
      { value: "5", label: "Engineers led" },
      { value: "1", label: "Product owned end to end" },
      { value: "Remote", label: "Distributed delivery" },
    ],
    tech: ["React.js", "TypeScript", "JavaScript", "Git", "GitHub"],
    featureTitle: "The delivery loop",
    featureBody:
      "Requirements arrive as conversation. They leave as tickets, branches, reviewed pull requests and a released build. Owning both ends of that loop is the job.",
    quote: "Coding the future of fashion, one feature at a time.",
  },
  {
    no: "02",
    company: "Optum Global Solutions",
    role: "Software Engineer",
    dates: "Oct 2023 — Nov 2025",
    place: "India",
    headline:
      "Event-driven renewal pipeline: from frequent failures to a 98%+ batch success rate.",
    summary:
      "Two years on SAMx Renewal — a large-scale healthcare insurance renewal platform — building the pipeline and the dashboard that moved ten thousand groups a month.",
    intro:
      "SAMx Renewal is a large-scale healthcare insurance renewal platform built on React.js, Node.js, TypeScript and MongoDB. Dharanya led fullstack design, development and maintenance of features across it, and independently owned the pipeline that replaced its manual monthly process.",
    resp: [
      "Led fullstack design, development and maintenance of SAMx Renewal features.",
      "Owned production reliability for her modules with Jenkins CI/CD, Kubernetes (Lens) and Kafka.",
      "Engaged across the full lifecycle: requirements, architecture, deployment, validation, post-release monitoring.",
      "Collaborated with team leads, managers and business stakeholders to move groups through the renewal lifecycle.",
    ],
    achv: [
      "Independently owned an event-driven Assumed Renewal API pipeline replacing a manual monthly process for ~10,000 insurance groups, connecting multiple internal systems end to end.",
      "Designed and shipped the Solaris Statistics dashboard for brokers and non-technical stakeholders.",
      "Mentored and trained 4 junior engineers within a 12-person Agile team through onboarding, pair programming and code review.",
    ],
    results: [
      { value: "98%+", label: "Batch run success rate" },
      { value: "~10,000", label: "Groups renewed monthly" },
      { value: "4", label: "Juniors mentored" },
    ],
    tech: [
      "React.js",
      "Node.js",
      "TypeScript",
      "MongoDB",
      "Kafka",
      "Kubernetes (Lens)",
      "Jenkins",
    ],
    featureTitle: "Solaris Statistics",
    featureBody:
      "A visual analytics tool used by brokers, business stakeholders and other non-technical users to track real-time renewal status across the ~10,000 insurance groups onboarded per month. The renewal lifecycle, finally readable at a glance.",
    quote: "A manual monthly ritual for ten thousand groups, replaced by events.",
  },
  {
    no: "03",
    company: "Optum Global Solutions",
    role: "Associate Software Engineer",
    dates: "Jul 2022 — Sep 2023",
    place: "India",
    headline:
      "Built the operational dashboards that gave engineering and business a shared view.",
    summary:
      "The first year on the platform: UI components, backend services, integrations, and the operational dashboards that made the system's health visible.",
    intro:
      "The apprenticeship years, spent inside the same platform from the other end. Fullstack features on SAMx Renewal with React.js, Node.js and MongoDB, contributing across UI components, backend services and integrations — and learning to ship in a regulated, fast-moving Agile environment.",
    resp: [
      "Built fullstack features for SAMx Renewal using React.js, Node.js and MongoDB.",
      "Contributed across UI components, backend services and integrations.",
      "Supported release validation, deployments and incident triage with Git, Jenkins and Kubernetes.",
      "Delivered well-tested code through pair programming and code review.",
    ],
    achv: [
      "Developed operational dashboards that improved visibility into system performance, renewal activity and integration health.",
      "Became a dependable pair of hands for release validation and incident triage.",
    ],
    results: [
      { value: "3", label: "Dashboards for ops visibility" },
      { value: "Agile", label: "Fast-paced delivery cadence" },
      { value: "2022", label: "Where the platform story starts" },
    ],
    tech: ["React.js", "Node.js", "MongoDB", "Git", "Jenkins", "Kubernetes"],
    featureTitle: "Visibility first",
    featureBody:
      "Dashboards for system performance, renewal activity and integration health — built so engineering and business stakeholders could argue from the same numbers.",
    quote: "You cannot fix what nobody can see.",
  },
];

const postSections = (p: Post): Section[] => [
  {
    kind: "prose",
    heading: `${p.no} · ${p.company}`,
    paragraphs: [p.headline, p.summary, p.intro],
  },
  {
    kind: "pairs",
    pairs: [
      { term: "Role", detail: p.role },
      { term: "Dates", detail: p.dates },
      { term: "Based", detail: p.place },
    ],
  },
  { kind: "list", heading: "Responsibilities", items: p.resp },
  { kind: "list", heading: "Achievements", items: p.achv },
  { kind: "metrics", heading: "By the numbers", metrics: p.results },
  { kind: "prose", heading: p.featureTitle, paragraphs: [p.featureBody] },
  { kind: "tags", heading: "Stack", tags: p.tech },
  { kind: "quote", text: p.quote },
];

/* The LinkedIn recommendation from the chapter's second page (experience.html:199-243).
   Kept in full — it is testimony, and paraphrasing it would be the one thing worse than
   dropping it. */
const RECOMMENDATION: Section[] = [
  {
    kind: "prose",
    heading: "On the record · what the lead says",
    paragraphs: [
      "Rohit Kumar — Senior Software Lead at UnitedHealth Group. December 10, 2025 · managed Dharanya directly.",
    ],
  },
  {
    kind: "quote",
    text: "Dharanya is a highly dependable full stack engineer who consistently delivers high quality solutions and is a real asset to any team.",
  },
  {
    kind: "prose",
    heading: "Technical excellence",
    paragraphs: [
      "Dharanya brings strong hands on expertise across React.js, Node.js, MongoDB, JavaScript, module federation, and end to end full stack development, which allows her to independently own features from UI to database.",
      "She learns new concepts quickly, writes clean and maintainable code, and is often the go to person for resolving complex issues in production and high pressure situations.",
    ],
  },
  {
    kind: "prose",
    heading: "Ownership and impact",
    paragraphs: [
      "In our project, she has independently managed critical production activities (PROD ASTs) during peak periods, demonstrating calm execution, sound judgment, and a strong focus on stability and performance.",
      "Her ability to multitask, prioritize, and still maintain high coding standards has significantly improved the team’s productivity and reliability of our releases.",
    ],
  },
  {
    kind: "prose",
    heading: "Collaboration and growth mindset",
    paragraphs: [
      "Dharanya actively seeks feedback, is open to new ideas, and continuously looks for ways to improve both her technical depth and delivery processes.",
      "She collaborates well with cross functional teams, communicates clearly with both technical and non technical stakeholders, and is ready to take on more leadership responsibilities as she grows.",
    ],
  },
  {
    kind: "prose",
    heading: "Strong recommendation",
    paragraphs: [
      "Given her technical strength in modern web technologies, her proactive attitude, and her track record of owning and delivering critical work, Dharanya is strongly recommended for any role that needs a capable and trustworthy full stack engineer.",
      "Any team looking for someone who combines deep technical understanding with reliability and initiative would benefit greatly from working with her.",
    ],
  },
  {
    kind: "links",
    links: [
      {
        label: "Read it on LinkedIn",
        href: "https://www.linkedin.com/in/dharanyathiyagarajan/details/recommendations/",
      },
    ],
  },
];

export const experienceContent: ChapterContent = {
  no: "02",
  title: "Field Notes",
  kicker: "Record of Work",
  standfirst:
    "Three posts, four years, one long argument that reliability is a feature.",
  sections: [...POSTS.flatMap(postSections), ...RECOMMENDATION],
};
