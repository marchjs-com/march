`readingProgressFeature` is the built-in layout feature behind `features={{ readingProgress: … }}`: a thin bar fixed to
the top edge of the window that fills from the start side as the reader scrolls down the page. It tells the reader how
much of a long article is left. It is off by default; turn it on per layout or per page.

## When to use

- Long reading pages: articles, documentation, legal texts.
- Not for app screens that do not scroll as a page (dashboards, editors): the bar would sit empty.
- Progress of a task (an upload, a step-by-step form) is not reading progress: use `Progress` or `Stepper` there.

## How it works

When the feature starts it adds a `div.m-reading-progress` at the end of `<body>` (a fixed, full-width strip above the
sticky header, with `pointer-events: none`). After the first paint it loads `Progress` and the scroll engine in their
own chunks and draws a `Progress` line without a track inside it; the line's fill is scaled by the page's scroll
position, from the inline start (mirrored in right-to-left pages), and it sets `aria-valuenow` on the bar as the reader scrolls. Because it is information and not decoration, it
keeps moving when the user prefers reduced motion. It is hidden when printing. The bar and the scroll listener are
removed when the layout (or the page that started it) goes away.

## Options

- `color` — a theme colour token (`"primary"`, `"success"`, `"brand-orange"`, `"cat-3"`, …) or any CSS colour
  (`"#e11d48"`, `"rebeccapurple"`). Default: the Progress colour (the theme's primary).
- `height` — the bar's thickness in pixels. Default `3`.
- `label` — the accessible name of the progress bar. Default "Reading progress", translated.

## Example

```tsx
import { Layout, Page } from "march/ui";
import { Outlet } from "march/router";

// Every page of this layout gets the bar, in the brand colour.
export const BlogLayout = () =>
  <Layout features={{ readingProgress: { color: "brand-orange", height: 4, label: "Article progress" } }}>
    <Outlet />
  </Layout>;

// Only this page gets it; it leaves with the page.
export const Terms = () =>
  <Page title="Terms of service" features={{ readingProgress: true }}>
    <article>…</article>
  </Page>;
```

## Common mistakes

- Giving it a colour name that is not a token or a CSS colour (`"orange-500"`): nothing valid is set and the bar uses
  the default colour.
- Expecting it to follow a scrolling panel: it follows the page's scroll, not a box inside it.
