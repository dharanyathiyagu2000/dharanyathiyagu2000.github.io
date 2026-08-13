import { createFileRoute } from "@tanstack/react-router";
import { ChapterPage } from "@/components/ChapterPage";

export const Route = createFileRoute("/experience")({
  head: () => ({
    meta: [
      { title: "Field Notes — Dharanya Thiyagarajan" },
      { name: "description", content: "Chapter 02: three posts, four years, and one long argument that reliability is a feature." },
    ],
  }),
  component: () => <ChapterPage page="experience" />,
});
