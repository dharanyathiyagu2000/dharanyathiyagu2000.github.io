import { createFileRoute } from "@tanstack/react-router";
import { ChapterPage } from "@/components/ChapterPage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dharanya Thiyagarajan — The Engineering Edition" },
      { name: "description", content: "A portfolio in five chapters: fullstack, event-driven and ML engineering, set as a magazine." },
    ],
  }),
  component: () => <ChapterPage page="index" />,
});
