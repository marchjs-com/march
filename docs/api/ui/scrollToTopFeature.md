`scrollToTopFeature` is the built-in layout feature behind `features={{ scrollToTop: … }}`: a "back to top" button in
a page corner that appears once the reader has scrolled down and smoothly scrolls back up when pressed. The default
`Layout` has it on, so most apps get it without writing anything; this export is the factory for when you want to
configure it in a list or start it from code.

## When to use

- Long pages (articles, feeds, settings) where getting back to the top by hand is tedious: leave it on.
- Short screens or full-height apps (an editor, a map) where the page itself does not scroll: turn it off with
  `features={{ scrollToTop: false }}`.
- A back-to-top button inside one scrolling box (a log panel), not the page: render `<ScrollToTop target={box}
  inline />` there instead.

## How it works

When the layout starts, the feature puts an empty wrapper into the corner (default `bottom-end`) and loads the
`ScrollToTop` component in its own chunk; after the first paint it renders the button into that wrapper. The button
follows the page's scroll (the window, or the app's main area when that is what scrolls), shows itself past
`threshold` pixels (or at the end of a page that cannot scroll that far), and scrolls back on the motion engine. When
the layout goes away, the button and its listeners are removed.

## Options

- `threshold` — pixels scrolled before it shows. Default `320`; `0` shows it always.
- `corner` — `"bottom-end"` (default), `"bottom-start"`, `"top-start"` or `"top-end"`.
- `order` — its place among other controls in that corner (lower = nearer the edge). Default `0`.
- `label` — the accessible name and tooltip. Default "Back to top", translated.
- Any other `ScrollToTop` prop: `icon`, `motion` (`"pop"`, `"fade"`, `"slide"`, `"none"`), `smooth`, `target`, `class`.

## Example

```tsx
import { Layout, scrollToTopFeature, readingProgressFeature } from "march/ui";

// As a config: keep it, but show it later and on the other side.
const a = <Layout features={{ scrollToTop: { threshold: 800, corner: "bottom-start", label: "Top" } }}>…</Layout>;

// As a list (replaces the defaults): only these two features run.
const b = <Layout features={[scrollToTopFeature({ motion: "fade" }), readingProgressFeature()]}>…</Layout>;
```

## Common mistakes

- Adding a `<ScrollToTop />` of your own while the layout feature is on: two buttons. Configure the feature instead.
- Turning it off on one page with Page's `features={{ scrollToTop: false }}`: that does not stop the layout's feature.
  Use `useLayout().disable("scrollToTop")`, or a Layout variant without it.
