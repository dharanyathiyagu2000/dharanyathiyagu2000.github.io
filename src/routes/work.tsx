import { createFileRoute } from "@tanstack/react-router";
import { ChapterPage } from "@/components/ChapterPage";

export const Route = createFileRoute("/work")({
  head: () => ({
    meta: [
      { title: "Selected Work — Dharanya Thiyagarajan" },
      { name: "description", content: "Chapter 03: four builds — a browser, a vehicle bus, a human body and this issue." },
    ],
  }),
  component: () => <ChapterPage page="work" />,
});
