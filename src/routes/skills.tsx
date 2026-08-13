import { createFileRoute } from "@tanstack/react-router";
import { ChapterPage } from "@/components/ChapterPage";

export const Route = createFileRoute("/skills")({
  head: () => ({
    meta: [
      { title: "The Toolkit — Dharanya Thiyagarajan" },
      { name: "description", content: "Chapter 04: nine shelves, in the order a feature travels through them." },
    ],
  }),
  component: () => <ChapterPage page="skills" />,
});
