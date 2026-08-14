import { useState } from "react";

/* The reply slip, for the plain edition.
 *
 * The designed chapter has a printed form; this one has the same four fields with none of
 * the paper. Both post to the service configured in public/form-config.js and both fall
 * back to a mailto: if no key is set or the request fails, so a letter is never lost.
 *
 * Deliberately native inputs with a 16px font size: anything smaller makes iOS Safari zoom
 * the whole page on focus, which then leaves the reader looking at a magnified fragment of
 * the form with no obvious way back. */

type State = "idle" | "sending" | "sent" | "handed-over";

export function ReplySlip() {
  const [state, setState] = useState<State>("idle");
  const [note, setNote] = useState("");

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "");
    const email = String(data.get("email") ?? "");
    const subject = String(data.get("subject") ?? "") || "Letter from the issue";
    const message = String(data.get("message") ?? "");

    const handOver = (why: string) => {
      setState("handed-over");
      setNote(why);
      const body = `${message}\n\n— ${name}\n${email}`;
      window.location.href =
        "mailto:dharanyathiyagarajan@gmail.com?subject=" +
        encodeURIComponent(subject) +
        "&body=" +
        encodeURIComponent(body);
    };

    const key = window.ISSUE_FORM_KEY;
    if (!key) return handOver("Opening your mail app — no delivery key is set yet.");

    setState("sending");
    setNote("");
    try {
      const res = await fetch(window.ISSUE_FORM_ENDPOINT!, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: key,
          name,
          email,
          subject,
          message,
          from_name: "The Engineering Edition",
        }),
      });
      const out = await res.json().catch(() => ({}) as { success?: boolean });
      if (!res.ok || !out.success) throw new Error("rejected");
      setState("sent");
      form.reset();
    } catch {
      handOver("Could not post it — opening your mail app instead.");
    }
  };

  if (state === "sent") {
    return (
      <section className="m-section">
        <h2>Reply slip</h2>
        <p className="m-sent">Posted. The letter is on its way — thank you.</p>
      </section>
    );
  }

  return (
    <section className="m-section">
      <h2>Reply slip</h2>
      <form className="m-form" onSubmit={submit}>
        <label htmlFor="m-name">Your name</label>
        <input id="m-name" name="name" required autoComplete="name" placeholder="Full name" />

        <label htmlFor="m-email">Return address</label>
        <input
          id="m-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@company.com"
        />

        <label htmlFor="m-subject">Subject</label>
        <input id="m-subject" name="subject" placeholder="Role, project or idea" />

        <label htmlFor="m-message">Your letter</label>
        <textarea
          id="m-message"
          name="message"
          required
          rows={5}
          placeholder="Tell me what you are building."
        />

        <button type="submit" disabled={state === "sending"}>
          {state === "sending" ? "Posting…" : "Post the letter"}
        </button>

        {note && (
          <p className="m-note" role="status">
            {note}
          </p>
        )}
      </form>
    </section>
  );
}
