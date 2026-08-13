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
