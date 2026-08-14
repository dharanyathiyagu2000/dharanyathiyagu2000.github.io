import type { ChapterContent, Section } from "./types";

/* Selected Work — chapter 03.
 *
 * Ported from work.html:1024-1183 `entries()`. Same approach as Field Notes: keep the
 * structured array, generate the sections, so all four projects are presented identically.
 *
 * The three project figures are real files under /public/assets and travel as figures. The
 * fourth project is this portfolio, whose figure in the designed edition reads "YOU ARE
 * LOOKING AT IT" — there is no image to carry, and on the plain edition the joke would be
 * false anyway, so it becomes a line of prose instead. */

type Project = {
  no: string;
  treatment: string;
  company: string;
  role: string;
  approach: string;
  builtWith: string;
  headline: string;
  problem: string;
  /** The index card's summary (work.html:100, 122, 188, 210). Often opens with `problem`
   *  verbatim and then adds the answer, which is why the renderer dedupes rather than
   *  printing both. */
  summary: string;
  /** The italic strapline under the card (work.html:104, 126, 192, 214) — the project in one
   *  line, and not the same text as `figure` or `quote`. */
  pull: string;
  intro: string;
  resp: string[];
  process: { step: string; body: string }[];
  architecture: string;
  flow: string[];
  flowSide: string;
  decisions: { challenge: string; decision: string }[];
  results: { value: string; label: string }[];
  tech: string[];
  figure: string;
  img?: string;
  quote: string;
};

const PROJECTS: Project[] = [
  {
    no: "01",
    treatment: "Cover feature",
    company: "HeroCar3D",
    role: "Sole designer and engineer",
    approach: "Runtime geometry · zero assets",
    builtWith: "React Three Fiber · Three.js · WebGL · MutationObserver",
    headline: "A procedural 3D web experience with zero static assets",
    problem:
      "A 3D hero section usually means a heavy model download and a broken page for anyone without WebGL.",
    summary:
      "A 3D hero section usually means a heavy model download and a broken page for anyone without WebGL. This one generates its geometry at runtime and degrades to an accessible list.",
    pull: "A wireframe car built entirely at runtime, with zero static 3D assets.",
    intro:
      "Hero sections that use 3D typically ship a model file and hope for the best. HeroCar3D asks the opposite question: what if the geometry never existed until the page ran?",
    resp: [
      "Built a procedurally generated 3D wireframe car hero section with React Three Fiber and Three.js, constructed entirely at runtime with zero static 3D assets.",
      "Implemented animated hotspot navigation over the model.",
      "Memoised geometry and added adaptive performance scaling.",
      "Synced automatic light/dark theming to the DOM via MutationObserver.",
      "Engineered graceful degradation: a WebGL fallback to an accessible navigation list, with full prefers-reduced-motion support.",
    ],
    process: [
      { step: "01", body: "Describe the car as parameters, not as a mesh file." },
      { step: "02", body: "Generate and memoise geometry once, on mount." },
      { step: "03", body: "Layer animated hotspots as navigation affordances." },
      { step: "04", body: "Scale detail adaptively to the device's frame budget." },
      { step: "05", body: "Fall back to semantic HTML when WebGL is absent." },
    ],
    architecture:
      "Runtime geometry generation → memoised buffers → React Three Fiber scene graph → hotspot overlay → adaptive performance scaler, with a DOM MutationObserver feeding theme changes into the material palette.",
    flow: [
      "Runtime geometry",
      "Memoised buffers",
      "R3F scene graph",
      "Hotspot overlay",
      "Adaptive scaler",
    ],
    flowSide: "DOM MutationObserver → material palette",
    decisions: [
      {
        challenge: "3D assets are heavy and slow the first paint.",
        decision: "Generate all geometry procedurally at runtime — nothing to download.",
      },
      {
        challenge: "WebGL is not guaranteed, and motion is not always welcome.",
        decision:
          "Ship an accessible navigation list fallback and honour prefers-reduced-motion.",
      },
      {
        challenge: "Re-generating geometry on every render destroys frame rate.",
        decision: "Memoise geometry and scale detail to the device.",
      },
    ],
    results: [
      { value: "0", label: "Static 3D assets" },
      { value: "100%", label: "Reduced-motion supported" },
      { value: "Adaptive", label: "Performance scaling" },
    ],
    tech: ["React Three Fiber", "Three.js", "TypeScript", "WebGL"],
    figure: "Runtime wireframe, both themes",
    img: "/assets/herocar3d-hero.png",
    quote:
      "A hero that costs nothing to download, renders itself, themes itself, and still works when the GPU says no.",
  },
  {
    no: "02",
    treatment: "Technical breakdown",
    company: "CAN Bus Intrusion Detection",
    role: "Researcher and engineer",
    approach: "ISO/SAE 21434 · TARA",
    builtWith: "Python · scikit-learn · Isolation Forest · HCRL Car Hacking Dataset",
    headline: "An ISO/SAE 21434-aligned prototype",
    problem:
      "A vehicle's CAN bus trusts every message on it. Attacks look like ordinary traffic until they don't.",
    summary:
      "A vehicle's CAN bus trusts every message on it. A rule-based baseline set against an unsupervised Isolation Forest, across four attack classes of the HCRL Car Hacking Dataset.",
    pull:
      "Rule-based baseline versus unsupervised detection, framed in ISO/SAE 21434 vocabulary.",
    intro:
      "The CAN bus has no native authentication. Intrusion detection therefore has to infer malice from timing and payload structure alone — and any prototype has to be framed in the language a safety team will accept.",
    resp: [
      "Built a Python intrusion detection prototype comparing a rule-based baseline against an unsupervised Isolation Forest from scikit-learn.",
      "Evaluated four attack classes from the HCRL Car Hacking Dataset.",
      "Engineered sliding-window features over the message stream.",
      "Measured with precision, recall and F1 rather than accuracy alone.",
      "Framed the work end to end in ISO/SAE 21434 threat-modeling vocabulary: TARA, assets, threat scenarios, attack paths.",
    ],
    process: [
      { step: "01", body: "Model the threat: assets, threat scenarios, attack paths (TARA)." },
      { step: "02", body: "Engineer sliding-window features from raw CAN frames." },
      { step: "03", body: "Establish a rule-based baseline as the control." },
      { step: "04", body: "Train an unsupervised Isolation Forest on normal traffic." },
      { step: "05", body: "Compare on precision, recall and F1 across four attack classes." },
    ],
    architecture:
      "Raw CAN capture → sliding-window feature engineering → two parallel detectors (rule baseline, Isolation Forest) → per-attack-class evaluation harness reporting precision, recall and F1.",
    flow: [
      "Raw CAN capture",
      "Sliding-window features",
      "Rule baseline / Isolation Forest",
      "Evaluation harness",
    ],
    flowSide: "Reported per attack class: precision · recall · F1",
    decisions: [
      {
        challenge: "Labelled attack data is scarce in the field.",
        decision:
          "Use an unsupervised model trained on normal traffic, so novel attacks still register.",
      },
      {
        challenge: "Research prototypes rarely survive contact with a safety process.",
        decision:
          "Frame the whole study in ISO/SAE 21434 TARA vocabulary from the start.",
      },
    ],
    results: [
      { value: "4", label: "Attack classes evaluated" },
      { value: "2", label: "Detectors compared" },
      { value: "21434", label: "Threat model vocabulary" },
    ],
    tech: ["Python", "scikit-learn", "pandas", "NumPy", "Isolation Forest"],
    figure: "CAN traffic across four attack scenarios",
    img: "/assets/canbus-attack-scenarios.png",
    quote:
      "A reproducible comparison that says plainly where rules are enough and where anomaly detection earns its keep.",
  },
  {
    no: "03",
    treatment: "Implementation study",
    company: "3D Anthropometric Measurement",
    role: "Researcher and engineer",
    approach: "NOMO3D · 375 scans",
    builtWith: "SMPL mesh registration · non-rigid ICP · non-linear SVR · NOMO3D",
    headline: "Body measurement from a mesh, not a tape",
    problem:
      "Reliable body measurements from a 3D scan, without a human holding a tape measure.",
    summary:
      "A published pipeline (Tampere University, 2020) rebuilt as a working workflow: registration first, measurement second — re-evaluated across the 375 scans of the NOMO3D dataset.",
    pull:
      "A measurement pipeline evaluated across 375 scans, from mesh to tape-equivalent numbers.",
    intro:
      "A raw 3D scan is a cloud of points with no anatomy. Turning it into a measurement means first agreeing on where the body is. This is an implementation study: the pipeline published by Yan, Wirta and Kämäräinen (Tampere University, 2020), rebuilt as a working workflow.",
    resp: [
      "Converted the published research pipeline into an implementable end-to-end workflow, built on SMPL template registration refined by non-rigid ICP.",
      "Extracted circumference paths across the registered mesh as features, using several nearby paths per measurement for robustness.",
      "Trained a non-linear SVR to map path lengths to true tape measurements, evaluated by MAE under five-fold cross validation.",
      "Evaluated across NOMO3D — 194 male and 181 female TC2 scanner scans.",
    ],
    process: [
      { step: "01", body: "Register an SMPL template to the raw scan." },
      { step: "02", body: "Refine the fit with non-rigid ICP." },
      { step: "03", body: "Trace circumference paths over the shared topology." },
      { step: "04", body: "Regress measurements with non-linear SVR." },
      { step: "05", body: "Evaluate by MAE under five-fold cross validation." },
    ],
    architecture:
      "Raw scan → SMPL template registration → non-rigid ICP refinement → geometric feature extraction → non-linear SVR regression → measurement set.",
    flow: [
      "Raw scan",
      "SMPL registration",
      "Non-rigid ICP",
      "Geometric features",
      "SVR regression",
      "Measurement set",
    ],
    flowSide:
      "After Yan, Wirta & Kämäräinen (2020) · evaluated by MAE across 375 NOMO3D scans",
    decisions: [
      {
        challenge: "Scans vary in pose, topology and noise.",
        decision:
          "Register a common SMPL template so every scan shares one coordinate system.",
      },
      {
        challenge: "Rigid alignment cannot follow soft-tissue variation.",
        decision: "Refine with non-rigid ICP before measuring anything.",
      },
      {
        challenge: "Geometry alone does not map linearly to tape measurements.",
        decision: "Learn the mapping with non-linear SVR regression.",
      },
    ],
    results: [
      { value: "375", label: "Scans in NOMO3D" },
      { value: "93%", label: "Best male success rate" },
      { value: "5-fold", label: "Cross validation" },
    ],
    tech: ["Python", "SMPL", "Non-rigid ICP", "SVR", "NumPy"],
    figure: "Scan to measurement, end to end",
    img: "/assets/anthro-pipeline.png",
    quote:
      "SVR does not replace the geometry. It learns the correction from repeatable mesh features to real clothing measurements.",
  },
  {
    no: "04",
    treatment: "Editorial system",
    company: "This Portfolio",
    role: "Designer and engineer",
    approach: "Five chapters · one issue",
    builtWith: "React · TypeScript · Web Animations API",
    headline: "A portfolio that behaves like a printed magazine",
    problem:
      "A portfolio site scrolls. A magazine turns. Scrolling flattens everything into one undifferentiated column.",
    summary:
      "A portfolio site scrolls. A magazine turns. This one is set as an issue — chapters, spreads, folios and pages that physically turn on the spine.",
    pull: "The document you are reading, built with no animation library.",
    intro:
      "Most engineering portfolios are a single scrolling column with a section per topic. This one is set as an issue: chapters, spreads, folios, marginalia — and pages that physically turn.",
    resp: [
      "Designed and built the issue as a set of chapter spreads, each a fixed 1796 × 1010 canvas scaled to the viewport.",
      "Engineered a real page-turn transition: a two-faced leaf rotating on the spine, with cast and spine shadows and a single visible face at any moment.",
      "Held the incoming spread as bare paper through the turn, then set it block by block on landing.",
      "Built the living paper — grain, light sweeps, drifting dust, ink-roller passes — from CSS and the Web Animations API alone.",
      "Wrote every chapter to degrade under prefers-reduced-motion to an instant, legible switch.",
    ],
    process: [
      { step: "01", body: "Set the grid: a fixed spread canvas, scaled rather than reflowed." },
      { step: "02", body: "Clone the current spread and cover the screen before any state changes." },
      { step: "03", body: "Turn a two-faced leaf on the spine, cutting faces at 90°." },
      { step: "04", body: "Land the new spread already fitted, then dissolve the overlay off it." },
      { step: "05", body: "Set the page: each block rises out of blur in reading order." },
    ],
    architecture:
      "Chapter state → cloned spread overlay → 3D leaf turn → pre-fitted landing spread → staggered block reveal.",
    flow: [
      "Chapter state",
      "Cloned overlay",
      "3D leaf turn",
      "Pre-fitted landing",
      "Staggered reveal",
    ],
    flowSide: "Reduced motion collapses the whole chain to an instant switch",
    decisions: [
      {
        challenge: "A state swap mid-transition shows both spreads at once.",
        decision:
          "Cover the screen with a clone of the current spread before anything changes.",
      },
      {
        challenge:
          "Filters and shadows on a 3D element flatten the scene and bleed both leaf faces together.",
        decision:
          "Keep shadows off the transformed nodes and hard-cut the faces as the leaf passes upright.",
      },
      {
        challenge: "Re-fitting after the turn reads as a page refresh.",
        decision: "Fit the landing spread at the start of the turn, hidden behind the overlay.",
      },
    ],
    results: [
      { value: "5", label: "Chapters in the issue" },
      { value: "1796", label: "px spread canvas" },
      { value: "0", label: "Animation libraries" },
    ],
    tech: ["React", "TypeScript", "Web Animations API", "CSS"],
    figure: "You are looking at it",
    quote:
      "The medium is the argument: a portfolio that reads like an issue, and turns like one.",
  },
];

const projectSections = (p: Project): Section[] => {
  /* `summary` usually opens with `problem` word for word and then adds the answer, so
     printing both would repeat a sentence. Drop the shorter one when it is contained in
     the longer, which loses nothing and needs no per-project special-casing. */
  const lede = p.summary.includes(p.problem)
    ? [p.summary]
    : [p.problem, p.summary];

  const out: Section[] = [
    {
      kind: "prose",
      heading: `${p.no} · ${p.company}`,
      paragraphs: [p.headline, ...lede, p.intro],
    },
    { kind: "quote", text: p.pull },
    {
      kind: "pairs",
      pairs: [
        { term: "Treatment", detail: p.treatment },
        { term: "Role", detail: p.role },
        { term: "Approach", detail: p.approach },
        { term: "Built with", detail: p.builtWith },
      ],
    },
  ];

  if (p.img) {
    out.push({ kind: "figure", src: p.img, alt: p.figure, caption: p.figure });
  } else {
    // The fourth project's figure is the site itself; on this edition that claim is not
    // true, so it is stated rather than shown.
    out.push({ kind: "prose", paragraphs: [`Figure: ${p.figure}.`] });
  }

  out.push(
    { kind: "list", heading: "What I did", items: p.resp },
    { kind: "steps", heading: "Process", steps: p.process },
    {
      kind: "prose",
      heading: "Architecture",
      paragraphs: [p.architecture, p.flowSide],
    },
    { kind: "tags", heading: "The pipeline", tags: p.flow },
    {
      kind: "pairs",
      heading: "Decisions",
      pairs: p.decisions.map((d) => ({ term: d.challenge, detail: d.decision })),
    },
    { kind: "metrics", heading: "Results", metrics: p.results },
    { kind: "tags", heading: "Stack", tags: p.tech },
    { kind: "quote", text: p.quote },
  );

  return out;
};

export const workContent: ChapterContent = {
  no: "03",
  title: "Selected Work",
  kicker: "Projects",
  // The chapter's own words (work.html:66), not a paraphrase. It says "three features"
  // because the fourth project is this portfolio, introduced on the index's second page.
  standfirst:
    "Three features, three different appetites: a hero section that builds itself, a detector that learns what normal looks like, and a pipeline that measures a body from a mesh.",
  sections: PROJECTS.flatMap(projectSections),
};
