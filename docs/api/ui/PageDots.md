`PageDots` is the row of small dots that tells you which page of a short sequence you are on: under an image carousel,
beside a story, at the bottom of an onboarding flow. There is one dot per page; the current one is longer and takes
the accent colour. It works in two modes. Without a change handler it only shows the position. With `onChange` (or
`bind:value`) each dot becomes a button, so people can click or use the arrow keys to jump to a page.

## When to use

- A handful of pages (2–10) that people swipe or step through, where the number itself does not matter:
  **PageDots**.
- Many pages, or pages people need to reach by number (search results, tables): **Pagination**.
- Ordered stages of a task with names ("Account", "Profile", "Done"): **Steps** or **Stepper**.
- Position in a long scrolling page, with section names: **SectionTimeline**.
- A full slideshow with swiping and autoplay: **Carousel**, which already draws PageDots for you.

## How it works

PageDots runs once and renders a `<div>` with one child per page. `count` and `value` can be plain numbers or
accessors; when `count` changes the dots are rebuilt, when `value` changes only the classes and attributes move.

- `value` is 0-based and clamped into `0 … count - 1`, so a value out of range marks the nearest end.
- The component does not keep its own current page. In interactive mode a click or a key calls `setValue(i)` (what
  `bind:value` uses) and then `onChange(i)`; you store the number and pass it back as `value`.
- Interactive mode is chosen once, when the component is created: if neither `onChange` nor `setValue` is given, the
  dots are plain `<span>`s.
- `dot(index, active)` replaces the content of each dot (a number, a thumbnail). It is called once per dot, when the
  dots are built; `active` is an accessor, so return a function (`() => (active() ? … : …)`) for content that follows
  the current page.
- `variant="pill"` (default) stretches the current dot; `"dot"` keeps every dot the same size and changes only the
  colour. The colour comes from `m:color`.

## Props

- `count` — number of pages. Required.
- `value` — the current page, 0-based. Default `0`.
- `onChange` — `(index) => void`; makes the dots buttons.
- `setValue` — the same call, used by `bind:value`.
- `labels` — `{ group?, page?(n), status?(n, count) }`: the group's name (default "Pages"), each dot's name (default
  "Page n", n from 1) and the read-only text (default "Page n of N"). Defaults are translated.
- `size` — `"sm"`, `"md"` (default) or `"lg"`.
- `variant` — `"pill"` (default) or `"dot"`.
- `orientation` — `"horizontal"` (default) or `"vertical"` (beside a vertical story or slide stack).
- `dot` — `(index, active) => content`, your own dot content.
- `decorative` — read-only dots hidden from screen readers, when the position is already announced elsewhere.
- `disabled` — disables the dot buttons (a signal works).
- `class` — extra class on the group.

## Example

```tsx
import { PageDots, Button } from "march/ui";

function Onboarding(props: { slides: () => unknown[] }) {
  let $page = 0;
  const last = () => props.slides().length - 1;
  return <section class="onboarding">
    {props.slides()[$page]}
    {/* interactive: click or arrow keys jump to a slide */}
    <PageDots count={() => props.slides().length} bind:value={$page} m:color="brand-orange"
      labels={{ group: "Slides", page: (n) => `Slide ${n}` }} />
    <Button variant="primary" disabled={$page === last()} on:click={() => { $page = $page + 1; }}>Next</Button>
  </section>;
}
```

A read-only position, for example in a story header: `<PageDots count={5} value={$story} size="sm" />`.

## Accessibility and keyboard

Interactive: a `group` named by `labels.group`, with one button per page named "Page n"; the current one has
`aria-current="true"` and is the only Tab stop. ← / → (↑ / ↓ when vertical, mirrored in right-to-left text) move to the
previous or next page and select it; Home and End go to the first and last. Keys stop at the ends; they do not wrap, and an arrow key at either end does not call `onChange` again with the same page.
The clickable area around each dot is larger than the dot. Read-only: a single `role="img"` named "Page n of N", or
hidden entirely with `decorative`. With reduced motion the dot does not animate its size.

## Common mistakes

- Treating `value` as 1-based: the first page is `0` (Pagination, by contrast, starts at 1).
- Writing `value={$page}` without `onChange` and expecting clicks to work: without a handler the dots are not buttons.
- Using it for 30 pages: the dots become too small to hit and say nothing; use Pagination.
- Writing `dot={(i, active) => (active() ? "●" : "○")}`: the function runs once, so the mark never changes. Return a
  function instead: `dot={(i, active) => () => (active() ? "●" : "○")}`.
