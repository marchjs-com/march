`ThreadNav` is an app navigation drawn as a thread along the side of the screen, for sites and apps with a three-level
structure: sections › categories › pages (a documentation site, a component gallery, a large settings area). Each
section is a bead on the thread. Pressing a bead opens a capsule beside it with a search box and the section's
categories; the open category's pages hang from it on a second, smaller thread. A coloured drop sits on the bead of
where you are and flows to the new place when you move. While the capsule is closed, a small capsule shows the path to
where you are (section › category › page), and pressing one of its beads reopens the capsule at that level.

## When to use

- A three-level hierarchy that should stay out of the way until needed, with an expressive look: **ThreadNav**.
- A conventional sidebar with groups, pins, recents and a filter: **NavMenu** / **NavSidebar**.
- Dots for the sections of one long page, following the scroll: **SectionTimeline** (same magnifier).
- Only the "you are here" path: **Breadcrumbs**.

## How it works

ThreadNav runs once and renders a wrapper holding the rail (`<nav>` with the thread SVG, the drop and the beads), the
capsule while it is open, and the path capsule while it is closed. With `fixed` it is put in a `Portal` on
`document.body`, at the start edge of the screen.

- **Data.** `items` is the tree: `{ id, label, desc?, count?, color?, href?, children? }`. Top-level items are the
  sections (beads), their `children` the categories (capsule rows), theirs the pages. `color` (a colour token) is a
  section's colour: its bead, the drop and its capsule take it. `count` is shown beside a category. `desc` appears
  under the capsule while a row is pointed at or focused.
- **Where you are.** `value` is the id of a page, a category or a section; `threadPath(items, value)` finds the path
  that marks the bead, the category and the page.
- **Choosing.** A bead with children opens its capsule (pressing it again closes it); a bead without children is
  chosen directly. A category with pages expands or collapses its pages; one without pages is chosen. Choosing calls
  `onNavigate(item, path)`, where `path` runs from the section to the item, and closes the capsule
  (`closeOnNavigate`, default true). ThreadNav does not navigate: in `onNavigate` you call the router.
- **Links.** Rows with `href` render as `<a href>`. A Ctrl / Cmd / Shift / Alt click or a middle click opens a new tab
  (the browser's own), but a normal click is taken over and reported through `onNavigate` instead of following the link.
- **Search.** Typing filters categories and pages by label and description, ignoring case and accents; matching
  categories open to show their matching pages.
- **Motion.** The beads magnify like a dock near the pointer or the focused bead, the thread bends toward the pointer
  on a damped spring (`bend`), and the drop stretches as it flows. Under reduced motion the thread stays straight and
  the drop does not stretch.
- **Closing.** Escape, the × in the capsule header, or a press anywhere outside the component closes the capsule.

## Props

- `items` — the section › category › page tree (array or accessor). Required.
- `value` — id of where you are (value or accessor).
- `onNavigate` — `(item, path) => void`, a page (or an item without children) was chosen.
- `fixed` — pin to the start edge of the screen. Default `false` (fills its place).
- `magnify` — `false` turns the dock magnifier off. Default `true`.
- `reach` — how far the magnifier reaches, px. Default `120`.
- `grow` — extra room a fully magnified bead takes, px. Default `22`.
- `bend` — `false` keeps the thread straight. Default `true`.
- `search` — `false` removes the search box. Default `true`.
- `crumbs` — `false` removes the path capsule shown while closed. Default `true`.
- `closeOnNavigate` — `false` keeps the capsule open after a choice. Default `true`.
- `labels` — `{ group?, search?, close?, empty?, here? }`: the rail's name ("Navigation"), the search's placeholder and name
  ("Search"), the close button's name ("Close"), the empty result ("Nothing matches") and the name of the path capsule
  ("You are here"); all translated by default.
- `class` — extra class on the wrapper. CSS tokens `--m-thn-step` (room per bead) and `--m-thn-rail` (rail width).

## Example

```tsx
import { ThreadNav, type ThreadNavItem } from "march/ui";
import { navigate, path } from "march/router";

const sections: ThreadNavItem[] = [
  { id: "ui", label: "Components", color: "brand-blue", children: [
    { id: "ui/forms", label: "Forms", count: 2, children: [
      { id: "ui/forms/input", label: "Input", href: "/ui/forms/input", desc: "Text, number and email fields" },
      { id: "ui/forms/select", label: "Select", href: "/ui/forms/select" },
    ] },
  ] },
  { id: "guide", label: "Guide", color: "brand-green", href: "/guide" },   // no children: chosen directly
];

function DocsNav() {
  // the id of the current page comes from the address
  const here = () => path().slice(1);
  return <ThreadNav fixed items={sections} value={here}
    onNavigate={(item) => { if (item.href) void navigate(item.href); }} />;
}
```

## Accessibility and keyboard

The rail is a `nav` ("Navigation") of bead buttons, each named by its section; the bead of where you are has
`aria-current="location"` and is the only Tab stop (the first bead when `value` is outside the tree). A bead with a
capsule has `aria-expanded` and `aria-haspopup="dialog"`. On the rail ↑ / ↓ move, Home / End jump, → / Enter / Space
open the capsule and move focus into it. In the capsule (`role="dialog"`, named by the section) ↑ / ↓ / Home / End
move through rows, → expands a category, ← goes back (a page to its category, an open category closes, otherwise
back to the rail), and Escape closes and returns focus to the bead. Categories with pages have `aria-expanded`; the
current page has `aria-current="page"`. Row descriptions are announced through a polite live region.

## Common mistakes

- Expecting ThreadNav to change the page: it only calls `onNavigate`; navigate there yourself.
- Reusing ids across the tree: `threadPath` returns the first match, so ids must be unique in the whole tree (paths
  like `"ui/forms/input"` work well).
- Putting four or more levels in `items`: only sections, categories and pages are drawn; deeper children are ignored.
- Expecting the capsule to trap focus like a modal dialog: it is non-modal; Tab can leave it, and a press outside
  closes it.
