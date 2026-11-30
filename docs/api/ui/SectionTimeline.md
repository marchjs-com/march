`SectionTimeline` is a column (or row) of dots, one per section of a long page: a documentation article, a landing
page, a long settings form. While the reader scrolls, it follows along: the section being read is in full colour, the
ones already passed are light, the ones ahead have no colour. Pressing a dot scrolls to its section. Near the pointer
or the focused dot it magnifies like a dock: the dots move apart and grow, and their names open beside them, so the
bar stays tiny until someone looks at it. With `hash` the address follows the reading (`#pricing`) and a shared link
opens at that section.

## When to use

- A long page with named sections that people scroll and jump through: **SectionTimeline**.
- A visible table of contents with the section titles always shown: a list of links or **NavMenu**-like sidebar.
- Separate pages, not sections of one page: **Tabs**, **Breadcrumbs** or **NavMenu**.
- A few slides of a carousel: **PageDots**.
- Steps of a task the user completes in order: **Steps** / **Stepper**.

## How it works

SectionTimeline runs once and renders `<nav><div class="m-stl-rail"><ol>…</ol></div></nav>`; with `fixed` it is put
in a `Portal` on `document.body`, at the end edge (vertical) or the bottom (horizontal) of the screen.

- **Items.** `{ label, target, slug?, placeholder? }`, in page order. `target` is the section: an element, a CSS
  selector, or a getter that may return `null` while the section is not drawn yet. With `slug` the dot is a link to
  `#slug`; without it the dot is a button.
- **Following the reading.** It listens to `scroll` on `root` (or the window) and to `resize`, and once per frame finds
  the last section whose start has passed the reading line: `line` (default `0.33`) of the box's height (or width when
  `axis="x"`). That index becomes current; above the first section it is `-1`. Every change calls `onChange(index)`.
- **Jumping.** A press marks the section as current at once, then scrolls so it stands `offset` px (default 80, room
  for a sticky header) from the box's start, smoothly unless `smooth={false}` or reduced motion. If content above
  is still arriving and pushes the section, it scrolls again until it stays.
- **Lazy sections.** A section not drawn yet is reached through its `placeholder` (for example the slot of a lazy
  part): the timeline scrolls to the placeholder so it loads, waits, and then scrolls to the section.
- **Hash.** With `hash`, the current section's `#slug` is written with `history.replaceState` (no history entry per
  section), and an address that already names a slug scrolls there once the page has drawn.
- **Motion.** `wave` colours the dots between the old and the new section one after another (default 480 ms in all,
  `false` for all at once). `intro` sweeps the magnifier once over all dots the first time the reader reaches the
  first section, so newcomers see the names. Both are skipped under reduced motion.
- **Cleanup.** When the owner is disposed, the scroll and resize listeners and the magnifier are removed.

## Props

- `items` — the sections, in page order (array or accessor). Required.
- `orientation` — `"vertical"` (default) column or `"horizontal"` row.
- `axis` — the direction the page or `root` scrolls: `"y"` (default) or `"x"`; any orientation works with any axis.
- `fixed` — pin to the screen edge. Default `false` (stays in place).
- `root` — the scrolling element (or a getter); default the page.
- `magnify` — `false` turns the dock magnifier off. Default `true`.
- `reach` — how far the magnifier reaches, px. Default `130`.
- `grow` — extra room a fully magnified dot takes, px. Default `28`.
- `intro` — sweep the magnifier once when the first section is reached. Default `false`.
- `hash` — keep `#slug` in the address and open at a section the address names. Default `false`.
- `offset` — room kept before a section scrolled to, px. Default `80`.
- `line` — the reading line, as a share of the box. Default `0.33`.
- `smooth` — smooth scrolling on a press. Default `true`.
- `wave` — length of the colour wave in ms, or `false`. Default `480`.
- `onChange` — `(index) => void`, the section being read changed (`-1` above the first).
- `labels` — `{ group? }`: the `<nav>`'s name. Default "Sections" (translated).
- `label` — `(item, index) => content`: your own content for the name beside a dot.
- `class` — extra class on the `<nav>`. The dot colour comes from `m:color`; CSS tokens `--m-stl-step`, `--m-stl-c`
  and `--m-stl-past` fine-tune spacing and colours.

## Example

```tsx
import { SectionTimeline } from "march/ui";

function Guide() {
  let $read = -1;
  return <article>
    <SectionTimeline fixed hash intro onChange={(i) => { $read = i; }} items={[
      { label: "Install", target: "#install", slug: "install" },
      { label: "First component", target: "#first", slug: "first" },
      // drawn later by a lazy part: reached through its slot
      { label: "Deploy", target: () => document.getElementById("deploy"), slug: "deploy",
        placeholder: () => document.getElementById("deploy-slot") },
    ]} />
    <section id="install">…</section>
    <section id="first">…</section>
    <div id="deploy-slot"><DeploySection /></div>
    <p>{$read + 1} of 3 sections read</p>
  </article>;
}
```

## Accessibility and keyboard

A `nav` named "Sections" with an ordered list of links (with `slug`) or buttons, each named by its label. The section
being read has `aria-current="location"` and is the only Tab stop (the first dot before any section is reached). ↑ / ↓
in a column, ← / → in a row (mirrored in right-to-left text) move focus between dots; Home and End go to the first and
the last; Enter or a click scrolls. Focusing a dot magnifies around it and shows its name; the visible names are
`aria-hidden` because the dot already carries the name. Under reduced motion the magnifier appears without motion and
scrolling is instant.

## Common mistakes

- Giving `target` a selector for a section that is rendered later without a `placeholder`: the dot cannot reach it
  until it exists. Use a getter plus `placeholder` for lazy parts.
- Sections not in page order: the current section is the last one whose start passed the line, so order matters.
- A sticky header taller than 80px covering the section after a jump: raise `offset`.
- Slugs with spaces or `#`: use letters, digits and `-`; the timeline adds the `#` itself.
- Putting it inside a scrolling panel without `root`: it would follow the window, not the panel.
