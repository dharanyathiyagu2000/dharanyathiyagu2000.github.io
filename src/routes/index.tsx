import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dharanya Thiyagarajan — The Engineering Edition" },
      { name: "description", content: "A portfolio in five chapters: fullstack, event-driven and ML engineering, set as a magazine." },
    ],
  }),
  // The chapter frame is owned by ChapterHost in __root.tsx, so it survives this
  // navigation instead of being torn down with the route.
  component: () => null,
});
