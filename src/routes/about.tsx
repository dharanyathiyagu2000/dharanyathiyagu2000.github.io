import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "The Origin — Dharanya Thiyagarajan" },
      { name: "description", content: "Chapter 01: from Tirupur to Gothenburg, and the five marks along the way." },
    ],
  }),
  component: () => null,
});
