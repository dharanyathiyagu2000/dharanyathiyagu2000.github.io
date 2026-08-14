import { useRouterState } from "@tanstack/react-router";
import { ChapterHost } from "@/components/ChapterHost";
import { MobileChapter } from "@/mobile/MobileChapter";
import { useIsNarrow } from "./useIsNarrow";
import { isRoute, type Route } from "@/content/issue";
import type { ChapterContent } from "@/content/types";
import { skillsContent } from "@/content/skills";
import { contactContent } from "@/content/contact";
import { endContent } from "@/content/end";
import { coverContent } from "@/content/cover";
import { aboutContent } from "@/content/about";
import { experienceContent } from "@/content/experience";
import { workContent } from "@/content/work";
import "@/mobile/mobile.css";

/* Which edition the reader gets.
 *
 * The two paths share nothing but the URL. Wide screens get ChapterHost — the iframe, the
 * page-turn engine, the crosshair. Narrow screens get a scrolling page built from content
 * data and never load a chapter document at all, which is why none of the designed
 * edition's touch problems (sticky :hover rules compiled with !important, nav chips that
 * scale down to single-digit pixels) need fixing: on a phone that markup is never rendered.
 *
 * Chapters are added by extending this map. A route with no entry yet falls back to the
 * designed edition rather than rendering nothing, so this ships from the first chapter. */
const CONTENT: Partial<Record<Route, ChapterContent>> = {
  "/": coverContent,
  "/about": aboutContent,
  "/experience": experienceContent,
  "/work": workContent,
  "/skills": skillsContent,
  "/contact": contactContent,
  "/end": endContent,
};

export function Edition() {
  const narrow = useIsNarrow();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (narrow) {
    const route = isRoute(pathname) ? pathname : null;
    const content = route ? CONTENT[route] : undefined;
    if (route && content) {
      return <MobileChapter route={route} content={content} />;
    }
  }

  return <ChapterHost />;
}
