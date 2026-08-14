import { Link } from "@tanstack/react-router";
import { NoticeBar } from "@/edition/NoticeBar";
import { SectionView } from "./Section";
import { neighbours, titleOf, type Route } from "@/content/issue";
import type { ChapterContent } from "@/content/types";

/* A chapter as one scrolling page.
 *
 * Navigation is real router Links, not the page-turn engine: on this edition there is no
 * leaf, no overlay and no iframe, so a chapter change is an ordinary route change. That
 * also means the browser Back button behaves properly here, which it still does not on the
 * designed edition. */
export function MobileChapter({
  route,
  content,
}: {
  route: Route;
  content: ChapterContent;
}) {
  const { previous, next } = neighbours(route);

  return (
    <div className="m-root">
      <NoticeBar />

      <article className="m-chapter">
        <header className="m-masthead">
          <p className="m-kicker">
            {content.no ? `Chapter ${content.no} · ` : ""}
            {content.kicker}
          </p>
          <h1>{content.title}</h1>
          {content.standfirst && <p className="m-standfirst">{content.standfirst}</p>}
        </header>

        {content.sections.map((section, i) => (
          <SectionView key={i} section={section} />
        ))}

        <nav className="m-nav" aria-label="Chapters">
          {previous && (
            <Link to={previous} className="m-nav-link">
              <span className="m-note">Previous</span>
              <span className="m-nav-title">{titleOf(previous)}</span>
            </Link>
          )}
          {next && (
            <Link to={next} className="m-nav-link m-nav-next">
              <span className="m-note">Next</span>
              <span className="m-nav-title">{titleOf(next)}</span>
            </Link>
          )}
        </nav>
      </article>
    </div>
  );
}
