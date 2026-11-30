`ScrollProgress` is a thin bar that fills as the page, or one article, is read. It is usually fixed to the top of the
viewport (a reading-progress strip on a blog post) but can sit inline in the layout. The fill is a brand gradient or a
single accent colour; screen readers get the same information as a progress bar whose value is the percentage read.

## When to use

- "How far through the article am I?": **ScrollProgress**, with `target` set to the article for long pages with other
  content around it.
- Progress of a task or an upload: **Progress** (it has a real value you control).
- A section whose parts light up while scrolling: **Roadmap**, **ScrollStory**.

## How it works

It is a `Progress` of variant `line` with its fill driven by the motion core's `scrollIndicator`, a transform scale
from the inline start (the right side in RTL) to full, so it costs no layout.

- **What is measured.** Without `target` the whole page scroll. With `target={() => document.querySelector(".post")}` (a function, read after the
  bar is mounted) the passage of that element: the bar is empty when the article starts to enter the viewport range and full
  at its end (range 12 %–88 % of the passage, so the bar completes slightly before the end).
- **Accessibility value.** A second listener rounds the progress to a whole percent and writes it to the `progressbar`
  value only when it changes (about 100 updates over a page).
- **Position.** `fixed` (default) pins the bar to the top; `inline` places it where you put it and also draws the track.
- **Cleanup.** The listeners start in a microtask and are removed with the owner. If the bar is removed before that,
  nothing starts.

## Props

- `target` — `() => Element | null`; measure this element instead of the page.
- `position` — `"fixed"` (default) or `"inline"`.
- `paint` — `"gradient"` (default, brand colours) or `"accent"`.
- `size` — bar height in px, default 3.
- `color` — a theme colour token; wins over `paint`.
- `label` — accessible name, default "Reading progress" (translated).
- `class` — extra class on the bar.

## Example

```tsx
import { ScrollProgress } from "march/landing";

function Post(props: { title: string; children?: unknown }) {
  return <>
    {/* fills while this article scrolls past, not the whole page */}
    <ScrollProgress target={() => document.querySelector(".post")} size={4} label="Reading progress" />
    <article class="post">
      <h1>{props.title}</h1>
      {props.children}
    </article>
  </>;
}

// the simplest form: a gradient bar for the whole page
const Page = () => <><ScrollProgress /><main>…</main></>;
```

## Accessibility and keyboard

The bar is a `progressbar` with an accessible name (`label`) and a value from 0 to 100. It is not focusable and has no
keyboard behaviour. Because it only scales, it is shown (and updates) even with reduced motion.

## Common mistakes

- Putting two fixed bars on a page: they overlap at the top.
- Passing `target` as an element: it is a function, `() => element`, because the element exists only after mounting.
- Expecting a number prop: you cannot set the value; for a controlled value use `Progress`.
- A fixed bar under a sticky `SiteNav`: set a `z-index`/offset in your CSS if the nav covers it.
