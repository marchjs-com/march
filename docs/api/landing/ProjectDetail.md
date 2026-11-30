`ProjectDetail` is the page of one portfolio project. From top to bottom it shows a back button, the category line, a big
title with the summary, the cover, a column of facts (role, client, year, category, services as chips, links) beside the
story, a gallery of pictures that open in the lightbox, and a card for the next project. It is the other half of
`ProjectGrid`: both name their cover `project-<id>`, so a shared-element transition can make the grid card grow into
this page.

## When to use

- A case-study page or a "selected work" detail view: **ProjectDetail**.
- The overview with filters that leads here: **ProjectGrid**.
- A generic article or blog page: build it with **SiteSection** and your own content; ProjectDetail expects a `Project`.

## How it works

The component runs once and returns an `<article>`. It takes a `ProjectDetails` object, which is a `Project` from
ProjectGrid (`id`, `title`, `category?`, `year?`, `summary?`, `cover`, `href?`) plus `role?`, `client?`, `services?`
(string list), `body?` (paragraphs or any nodes), `gallery?` and `links?`. Parts without data are not drawn: no `body`,
no story block; no `services`, no chips.

- **Heading.** A `SectionHead` at size `xl`, start-aligned, rendered as `<h1>`; the category is its eyebrow, the summary
  its lead.
- **Cover.** The main cover is loaded eagerly (it is on the first screen) and marked `data-m-shared`; the name is
  `shared` or `project-<id>`.
- **Facts.** A key/value list of the role, client, year and category that exist. `facts={false}` removes it.
- **Gallery.** A picture (`{ src, alt, … }`) becomes a button that opens the image in the lightbox; a ready node is placed
  as it is.
- **Next project.** A link card at the end. With `next.onOpen` a click calls `onOpen(project, coverElement)` and cancels
  the navigation (start your transition there); without it the card is a plain link to the project's `href` or `#id`.
- **Entrance.** The heading and the story enter with Reveal; `reveal={false}` removes it.

## Props

- `project` — the `ProjectDetails` object. Without it the component draws an empty page instead of failing.
- `onBack` — a function; when present, a ghost "All projects" button with an arrow is shown.
- `next` — `{ project, onOpen? }`.
- `shared` — shared-element name of the cover (default `project-<id>`).
- `eyebrow` — `false` hides the category line above the title.
- `facts` — `false` hides the facts list.
- `backIcon` — an icon, or `false` for none. `nextIcon` — an icon or node after the next title, or `false`.
- `reveal` — Reveal options or `false`.
- `labels` — `back`, `next`, `role`, `client`, `year`, `category`, `services` (accessible name of the chip list),
  `openImage(n)` (accessible name of a gallery picture); each has a translated default.
- `class` — extra class on the root.

## Example

```tsx
import { ProjectDetail } from "march/landing";

const orbit = {
  id: "orbit", title: "Orbit", category: "App", year: 2025,
  summary: "A habit tracker that people open every morning.",
  cover: { src: "/work/orbit.jpg", alt: "Orbit on a phone", width: 1600, height: 900 },
  role: "Design and build", client: "Orbit Labs", services: ["Branding", "iOS", "Web"],
  body: [<p>We started from one question: what is the smallest daily habit?</p>, <p>The result shipped in 12 weeks.</p>],
  gallery: [{ src: "/work/orbit-2.jpg", alt: "Streak screen", width: 1200, height: 800 }],
  links: [{ label: "Visit site", href: "https://orbit.example" }],
};

function OrbitPage(props: { onBack: () => void }) {
  return <ProjectDetail project={orbit} onBack={props.onBack}
    next={{ project: { id: "luma", title: "Luma", cover: <div class="luma-art" /> }, onOpen: (p, cover) => console.log("open", p.id, cover) }} />;
}
```

## Accessibility and keyboard

The title is the page's `<h1>`, so use one ProjectDetail per page. The services are a labelled list; each gallery
picture is a `<button>` named "Open image n" (`labels.openImage`) that opens the lightbox; the next card and the links
are ordinary links reachable with Tab.

## Common mistakes

- Using `ProjectDetail` inside a page that already has an `<h1>`: there would be two.
- Different `shared` names or ids than the grid card: the transition has nothing to connect; keep `project-<id>`.
- Passing `body` as one long string: pass an array of `<p>` nodes for paragraphs.
- Forgetting `onBack`: without it there is no way back inside the component.
