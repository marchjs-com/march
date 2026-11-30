`ProjectGrid` is the "work" section of a portfolio or agency site: a grid of cover cards (picture, title, category,
year, short summary) with filter chips built from the categories. Choosing a chip fades out the cards that no longer
match and glides the others into their new places; opening a card either hands its cover to your code (to start a
shared-element transition into a `ProjectDetail` page) or shows the picture in the lightbox.

## When to use

- A set of case studies, products or photos the visitor can filter and open: **ProjectGrid**.
- The page of one project that the card opens into: **ProjectDetail**.
- A plain image gallery with no titles or filters: a grid of `Picture` nodes and `openMedia`.
- Customer quotes or logos: **Testimonials**, **LogoCloud**.

## How it works

The component runs once. It builds one `<article>` card per project, reads the distinct `category` values and, when
there are two or more, renders an "All" chip plus one chip per category.

- **Filtering.** Choosing a chip sets the current category. Cards that do not match get `hidden`. With motion on
  (default) the leaving cards first fade and shrink for 180 ms, then the remaining ones glide to their new positions
  (FLIP) while the rest swap. A second choice made during the fade wins. With reduced motion, or `motion={false}`, the
  cards swap at once.
- **Covers.** `cover` is a `ProjectCover` (`{ src, alt, width, height }` : the size is reserved so the page does not
  jump, the image loads lazily) or any node (an illustration). Each cover carries `data-m-shared="project-<id>"`, the
  name `ProjectDetail` uses for its own cover, so a shared-element transition can connect the two.
- **Opening.** With `onOpen`, clicking the title link calls `onOpen(project, coverElement)` and cancels the default
  navigation. Without it, a project that has a picture cover and **no** `href` opens the picture in the lightbox
  (`lightbox={false}` disables that). A project with an `href` is a normal link.
- The cards enter with Reveal (rise, one after another).

## Props

- `projects` — array of `{ id, title, category?, year?, summary?, cover, href? }`. `id` must be unique: it names the
  shared element and the fallback link `#id`.
- `filters` — `false` hides the chips (default: shown when there are two or more categories).
- `cols` — `2` or `3` columns on wide screens (default 3); narrower screens reduce it.
- `onOpen` — `(project, cover) => void`.
- `lightbox` — default `true`; only used when there is no `onOpen`.
- `allLabel` — text of the "All" chip (a string or accessor; default "All", translated).
- `filtersLabel` — accessible name of the chip group (default "Filter projects").
- `arrow` — the arrow badge in the cover's corner, shown on hover: `true` (default), `false`, or `(project) => node`.
- `motion` — `false` swaps cards without animation.
- `reveal` — Reveal options, or `false` for no entrance.
- `class` — extra class on the root.

## Example

```tsx
import { ProjectGrid, ProjectDetail, SiteSection } from "march/landing";
import { sharedTransition } from "march/motion";

const work = [
  { id: "orbit", title: "Orbit", category: "App", year: 2025, summary: "A habit tracker.",
    cover: { src: "/work/orbit.jpg", alt: "Orbit on a phone", width: 1200, height: 800 } },
  { id: "luma", title: "Luma", category: "Brand", year: 2024,
    cover: { src: "/work/luma.jpg", alt: "Luma logo wall", width: 1200, height: 800 } },
];

function Work() {
  let $open: (typeof work)[number] | null = null;
  return <SiteSection id="work" title="Selected work">
    <If when={() => !$open} fallback={<ProjectDetail project={$open!} onBack={() => { $open = null; }} />}>
      {/* the cover grows into the detail page: both use the name project-<id> */}
      <ProjectGrid projects={work} onOpen={(p, cover) => sharedTransition(`project-${p.id}`, cover, () => { $open = p; })} />
    </If>
  </SiteSection>;
}
```

## Accessibility and keyboard

Each title is a real link (`<a>`) inside an `<h3>`, so Tab reaches every card and Enter opens it. The chips form a
labelled group and carry a selected state. The grid is `aria-live="polite"`, so a filter change is announced. The cover
image uses the `alt` from `ProjectCover`.

## Common mistakes

- Omitting `width` / `height` on a cover: the layout jumps while images load.
- Giving a project an `href` and expecting the lightbox: an `href` makes the card a normal link.
- Duplicate `id` values: shared-element names collide and the wrong cover animates.
- Categories written inconsistently ("Web", "web"): each spelling is a separate chip.
