# The Engineering Edition — TanStack Router build

A portfolio set as a magazine, arranged as a TanStack Router project on the same
routes as the original: `/about`, `/experience`, `/work`, `/skills`, `/contact`,
plus `/` for the cover and `/end` for the back cover.

## Run it

    npm install
    npm run dev

`npm run build` produces a static site in `dist/`; `npm run preview` serves it.
Routes are file-based — `@tanstack/router-plugin` generates `src/routeTree.gen.ts`
on the first dev run, so that file is not checked in.

## Layout

    src/
      main.tsx                 router setup
      routes/
        __root.tsx             shell
        index.tsx              /            cover
        about.tsx              /about       01 The Origin
        experience.tsx         /experience  02 Field Notes
        work.tsx               /work        03 Selected Work
        skills.tsx             /skills      04 The Toolkit
        contact.tsx            /contact     05 Let's Build
        end.tsx                /end         back cover
      components/
        ChapterPage.tsx        mounts a chapter and keeps the URL in step
      content/
        issue.ts               chapter list and profile details
    public/
      chapters/*.html          the chapters themselves
      assets/                  figures, portrait frames, textures
      support.js               component runtime
      page-turn.js             the page-turn engine
      image-slot.js            drop-target for empty figures

## Why the chapters are pages, not JSX

Each chapter is a fixed 1720 × 1010 spread with its own animation clock, and the
page turn works by rendering the *destination* offscreen, turning a leaf onto it,
then promoting it into view — the browser never navigates between chapters. Port
that into React components and the turn has to be rebuilt around React's render
cycle, losing the thing that makes the issue feel like paper.

So each route mounts its chapter as a page and mirrors the reader's position back
into the router, which keeps deep links, titles and descriptions working per
route. If you want the markup as real JSX components — editable in React, with
the turn reimplemented on top of the router — that is a larger port and worth
doing deliberately rather than mechanically.

## Editing

Chapter markup lives in `public/chapters/*.html`: plain HTML with inline styles,
no build step. Route metadata (titles, descriptions) lives in the route files.
Navigation between chapters is driven by the plates at the foot of each page
(`data-next`, `data-prev`, `data-cover`).
