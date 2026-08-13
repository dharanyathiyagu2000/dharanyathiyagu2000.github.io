import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Let's Build — Dharanya Thiyagarajan" },
      { name: "description", content: "Chapter 05: write in about roles, collaborations and interesting problems." },
    ],
  }),
  component: () => null,
});
