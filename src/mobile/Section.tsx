import type { Section } from "@/content/types";
import { Portrait } from "./Portrait";
import { ReplySlip } from "./ReplySlip";

/* One renderer per section kind, written once for every chapter.
 *
 * Everything here is ordinary document flow — no absolute positioning, no fixed sizes, no
 * transforms. That is the entire point: the designed edition is a fixed 1796x1010 sheet
 * scaled to fit, which is why it reaches 3.8px type on a phone. Nothing in this file is
 * scaled, so a size written here is the size the reader gets. */
export function SectionView({ section }: { section: Section }) {
  switch (section.kind) {
    case "prose":
      return (
        <section className="m-section">
          {section.heading && <h2>{section.heading}</h2>}
          {section.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      );

    case "list":
      return (
        <section className="m-section">
          {section.heading && <h2>{section.heading}</h2>}
          <ul className="m-list">
            {section.items.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>
      );

    case "steps":
      return (
        <section className="m-section">
          {section.heading && <h2>{section.heading}</h2>}
          <ol className="m-steps">
            {section.steps.map((s, i) => (
              <li key={i}>
                <span className="m-step-no">{s.step}</span>
                <span>{s.body}</span>
              </li>
            ))}
          </ol>
        </section>
      );

    case "pairs":
      return (
        <section className="m-section">
          {section.heading && <h2>{section.heading}</h2>}
          <dl className="m-pairs">
            {section.pairs.map((p, i) => (
              <div key={i}>
                <dt>{p.term}</dt>
                <dd>{p.detail}</dd>
              </div>
            ))}
          </dl>
        </section>
      );

    case "metrics":
      return (
        <section className="m-section">
          {section.heading && <h2>{section.heading}</h2>}
          <ul className="m-metrics">
            {section.metrics.map((m, i) => (
              <li key={i}>
                <strong>{m.value}</strong>
                <span>{m.label}</span>
              </li>
            ))}
          </ul>
        </section>
      );

    case "tags":
      return (
        <section className="m-section">
          {section.heading && <h2>{section.heading}</h2>}
          {section.note && <p className="m-note">{section.note}</p>}
          <ul className="m-tags">
            {section.tags.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>
      );

    case "figure":
      return (
        <figure className="m-figure">
          {/* Eager would block the first screen on a mobile connection for images that are
              usually several screens down. */}
          <img src={section.src} alt={section.alt} loading="lazy" decoding="async" />
          {section.caption && <figcaption>{section.caption}</figcaption>}
        </figure>
      );

    case "portrait":
      return <Portrait alt={section.alt} />;

    case "reply-slip":
      return <ReplySlip />;

    case "quote":
      return (
        <blockquote className="m-quote">
          <p>{section.text}</p>
        </blockquote>
      );

    case "links":
      return (
        <section className="m-section">
          {section.heading && <h2>{section.heading}</h2>}
          <ul className="m-links">
            {section.links.map((l, i) => {
              const external = /^https?:|^mailto:|^tel:/.test(l.href);
              return (
                <li key={i}>
                  <a
                    href={l.href}
                    {...(external
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                  >
                    {l.label}
                  </a>
                  {l.note && <span className="m-note">{l.note}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      );
  }
}
