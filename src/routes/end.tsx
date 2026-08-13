import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/end")({
  head: () => ({
    meta: [
      { title: "Thanks for reading — Dharanya Thiyagarajan" },
      { name: "description", content: "The back cover of Issue 01." },
    ],
  }),
  component: () => null,
});
