import { Outlet, createRootRoute } from "@tanstack/react-router";
import { ChapterHost } from "@/components/ChapterHost";

/* The chapter frame is mounted HERE, not inside a route, so that a route change
   re-renders it instead of replacing it. See the note in ChapterHost: when each route
   owned its own frame, arriving at a new chapter destroyed the frame the page-turn had
   just promoted and reloaded the chapter from scratch.

   The routes still exist and still carry their head/meta; they simply render nothing. */
export const Route = createRootRoute({
  component: () => (
    <>
      <ChapterHost />
      <Outlet />
    </>
  ),
});
