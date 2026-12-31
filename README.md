# arjun-thakur

Personal homepage: bio, current projects, and writing. Static site built with
Astro + Tailwind CSS, deployed to GitHub Pages.

Live at <https://itsnotarjun.github.io/arjun-thakur/>.

## Commands

| Command           | What it does                           |
| ----------------- | -------------------------------------- |
| `npm install`     | Install dependencies                   |
| `npm run dev`     | Local dev server at `localhost:4321`   |
| `npm run build`   | Production build into `dist/`          |
| `npm run preview` | Serve the built site locally           |
| `npm run check`   | Type-check `.astro` files              |

## Where things are

```
src/
  layouts/Base.astro            <head>, meta tags, fonts, global CSS
  components/
    ThemeToggle.astro           fixed top-left light/dark toggle
    SectionLabel.astro          mono uppercase section heading
    ProjectList.astro           "Current projects" rows
    BlogList.astro              "Blogs" rows
    Footer.astro                colophon
    Snake.astro                 bottom-right toy: pointer-chasing snake behind the text
    Handle.astro                @arjun heading: ticker intro + click-to-cycle handles
  pages/
    index.astro                 the homepage — bio, socials, projects, posts
    blog/
      index.astro               /blog/ — list of posts
      [slug].astro              /blog/<slug>/ — one post (rendered markdown)
    404.astro                   not-found page
  content/
    blog/*.md                   posts: frontmatter (title, description, date) + markdown
  content.config.ts             blog collection schema (glob loader)
  styles/global.css             design tokens (tokens, type scale, hover motion, .prose)
public/
  favicon.svg
  dots-light.png              right-hand panel image, light theme (PNG, 1408x2816)
  dots-dark.webp              right-hand panel image, dark theme (736x1472)
  dots-light.webp             older WebP of the light panel image (unused)
```

## Projects list

The **Current projects** block is a scrollable list (`ProjectList.astro`): the
`projects` array in `src/pages/index.astro` holds the public repos on
`github.com/ItsNotArjun`. Each row links to the repo in a new tab, with an ↗
marker, a status (wip / shipped / archived) and a year. About 4 rows show at a
time; the rest scrolls, with top/bottom fades driven by `data-*` attributes the
component's script sets from scroll position.

## Blog

Posts are markdown files in `src/content/blog/` (Astro content collection,
schema in `src/content.config.ts`); the file name becomes the URL slug.

```md
---
title: "Post title"
description: "One-line summary shown on the list and in meta tags"
date: 2026-12-31
---

## First heading

Body in markdown…
```

- `/blog/` lists every post, newest first; `/blog/<slug>/` renders one
  (`src/pages/blog/[slug].astro`), with the markdown styled by `.prose` in
  `global.css`.
- The **Blogs** block on the homepage reads the same collection, so adding a
  file is all it takes for a post to appear in both places.
- Markdown starts at `##`: the page renders the post title as its own `h1`.

## Design notes

- Style follows jhey.dev: monochrome `light-dark()` tokens, no accent color
  (selection, focus rings and highlights stay on browser defaults),
  mono uppercase labels, a fixed top-left theme toggle, small reveal on load.
- Layout follows leerob.com / jhey.dev: content column capped at 600px and
  left-aligned inside a 1400px container, with a sticky image panel on the
  right from `lg` (1024px) up (`object-cover`, top offset 1.5rem, height
  `calc(100svh - 3rem)`); bio, projects list and blog rows in the left column.
  The panel has one image per theme — `dots-light.webp` and `dots-dark.webp` —
  tagged `.theme-light` / `.theme-dark` (no-JS fallback). With JS (the script in
  `index.astro`) both are stacked and a theme switch wipes the new one in
  diagonally from top-left to bottom-right: a soft-edged mask band
  (`@property --wipe`, `linear-gradient(135deg, …)`) swept over 620ms.
  `prefers-reduced-motion` swaps instantly; rapid toggles cancel stale runs.
- Everything animates only inside `prefers-reduced-motion: no-preference`.
- Light and dark follow the OS (`color-scheme: light dark`) until the top-left
  button (`ThemeToggle.astro`, `role="switch"`) is clicked: that sets
  `<html data-theme="light|dark">`, which overrides `color-scheme`, and stores
  the choice in `localStorage["theme"]`. An inline script in `Base.astro` applies
  it before first paint. The icon shows the current mode (sun in light, moon in
  dark).
- `.theme-light` / `.theme-dark` (global.css) are the shared "show only in this
  effective theme" helpers — they honour the OS preference until a
  `data-theme` override exists, and drive both the toggle icons and the panel
  images.

## Handle heading

The `@arjun` heading is `Handle.astro`, fed the `handles` list in
`src/pages/index.astro`. On load it slides horizontally through each handle
once (under a second) and settles on the first. It is then a `<button>`: each
click slides to the next handle, wrapping around. Handles wider than the column
(mostly on phones) keep the display size and fade at the right edge. Under
`prefers-reduced-motion` there is no motion at all; clicks swap instantly.
Without JavaScript the static first handle shows.

## Background snake

A cosmetic toy in `Snake.astro`. The small head in the bottom-right corner
starts a snake that chases the pointer behind the page text. It eats dots to
grow; best length is kept in `localStorage` under `snake-best`. Esc or a second
click stops it.

Rules: for the first 2 seconds after it spawns (`GRACE_S`) the snake cannot
lose. After that it loses by running into its own trail, or by touching the
cursor (`CURSOR_HIT` px from the head, checked along the frame's movement so
it cannot tunnel past). Speed starts at `SPEED_START` px/s and rises by
`SPEED_RAMP` px/s every second, capped at `SPEED_MAX`.

Layering: the image panel sits at `z-index: -1`, the snake canvas is fixed at
`z-index: 0`, the main text column is `relative z-10`, the mark and snake UI
are `z-30`. So the snake passes over the image panel, and the panel dims to
40% opacity (it gets `[data-snake-over]`) whenever the snake's head or trail is
inside its box. The canvas ignores pointer events, so links and selection are
unaffected.

It never autostarts, is hidden on touch devices, and is hidden entirely under
`prefers-reduced-motion: reduce`.

## Deploying (GitHub Pages)

1. Create the repo `ItsNotArjun/arjun-thakur` and push this project to `main`.
2. Repo → Settings → Pages → **Source: GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml`
   (`withastro/action` + `actions/deploy-pages`).

The site is served from a subpath (`/arjun-thakur/`), so `site` and `base` in
`astro.config.mjs` must stay in sync. Moving to a user site
(`ItsNotArjun.github.io`) or a custom domain means updating those two values
and adding `public/CNAME`.
