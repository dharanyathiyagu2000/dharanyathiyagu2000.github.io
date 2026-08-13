/* Port of shelves() (public/chapters/skills.html:266-278), verbatim.

   It was a method returning a fresh array on every call, and paintRows/countTotal each
   called it — so the whole thing was reallocated several times per interaction. As a
   module const it is allocated once.

   The rack rows in the source markup hard-code their own counts (skills.html:160, 169,
   178, …) alongside these arrays. The two happen to agree today. The port derives the
   count from items.length so they cannot drift; see the follow-ups in the plan. */

export type Shelf = {
  no: string;
  group: string;
  note: string;
  items: string[];
};

export const SHELVES: Shelf[] = [
  {
    no: "01",
    group: "LANGUAGES",
    note: "The working vocabulary",
    items: ["TypeScript", "JavaScript", "Node.js", "Python", "C++", "SQL"],
  },
  {
    no: "02",
    group: "FRONTEND",
    note: "What the user actually touches",
    items: ["React.js", "HTML5", "CSS3", "Responsive UI development"],
  },
  {
    no: "03",
    group: "BACKEND & APIS",
    note: "Behind the glass",
    items: [
      "Node.js",
      "REST APIs",
      "Microservices",
      "Event-driven architecture",
      "Kafka",
    ],
  },
  {
    no: "04",
    group: "CLOUD",
    note: "Certified, CLF-C02",
    items: [
      "AWS",
      "Compute & storage",
      "IAM",
      "Serverless",
      "Cost optimisation",
    ],
  },
  {
    no: "05",
    group: "DATABASES",
    note: "Where state lives",
    items: ["MongoDB", "SQL"],
  },
  {
    no: "06",
    group: "DEVOPS",
    note: "How it reaches production",
    items: [
      "Kubernetes (Lens)",
      "Docker",
      "Jenkins CI/CD",
      "GitHub Actions",
      "Git",
    ],
  },
  {
    no: "07",
    group: "MACHINE LEARNING",
    note: "The second thread",
    items: [
      "scikit-learn",
      "pandas",
      "NumPy",
      "CNNs",
      "GANs",
      "Anomaly detection (Isolation Forest)",
      "Feature engineering",
    ],
  },
  {
    no: "08",
    group: "OTHER TOOLS",
    note: "Reliability, AI and ways of working",
    items: [
      "Production monitoring",
      "Release validation",
      "Incident response",
      "Power BI",
      "Excel",
      "LLM concepts & prompt engineering",
      "GitHub Copilot",
      "Agile / Scrum",
      "Code review & mentoring",
    ],
  },
  {
    no: "09",
    group: "AI TOOLS",
    note: "The newest bench",
    items: ["Lovable", "Claude Design", "Claude Code", "Sora", "Nano Banana"],
  },
];

/** 48. The figure the drawer's footer counts up to on arrival. */
export const TOTAL_ENTRIES = SHELVES.reduce((n, s) => n + s.items.length, 0);
