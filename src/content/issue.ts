export type Chapter = {
  no: string;
  title: string;
  kicker: string;
  to: string;
  /** file under /public/chapters that holds this chapter's page */
  page: string;
};

export const chapters: Chapter[] = [
  { no: "01", title: "The Origin", kicker: "About", to: "/about", page: "about" },
  { no: "02", title: "Field Notes", kicker: "Experience", to: "/experience", page: "experience" },
  { no: "03", title: "Selected Work", kicker: "Projects", to: "/work", page: "work" },
  { no: "04", title: "The Toolkit", kicker: "Skills", to: "/skills", page: "skills" },
  { no: "05", title: "Let's Build", kicker: "Contact", to: "/contact", page: "contact" },
];

/* The full running order, including the cover and the colophon — `chapters` above is the
   five numbered chapters only, which is what a contents list wants. The mobile edition
   needs the whole sequence to build its next/previous links. */
export const runningOrder = [
  "/",
  "/about",
  "/experience",
  "/work",
  "/skills",
  "/contact",
  "/end",
] as const;

export type Route = (typeof runningOrder)[number];

const TITLES: Record<Route, string> = {
  "/": "The Engineering Edition",
  "/about": "The Origin",
  "/experience": "Field Notes",
  "/work": "Selected Work",
  "/skills": "The Toolkit",
  "/contact": "Let's Build",
  "/end": "Thanks for reading",
};

export const isRoute = (path: string): path is Route =>
  (runningOrder as readonly string[]).includes(path);

export const titleOf = (route: Route) => TITLES[route];

/** The chapter before and after this one in the running order, for the foot of a mobile
 *  page. Null at either end of the issue. */
export const neighbours = (route: Route) => {
  const i = runningOrder.indexOf(route);
  return {
    previous: i > 0 ? runningOrder[i - 1] : null,
    next: i >= 0 && i < runningOrder.length - 1 ? runningOrder[i + 1] : null,
  };
};

export const profile = {
  name: "Dharanya Thiyagarajan",
  role: "Software Engineer",
  location: "Gothenburg, Sweden",
  email: "dharanyathiyagarajan@gmail.com",
  phone: "+46 764596458",
  linkedin: "linkedin.com/in/dharanyathiyagarajan",
  github: "github.com/dharanyathiyagu2000",
  quote: "Always learning. Always building.",
};
