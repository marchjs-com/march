`routeFocusFeature` is the built-in layout feature behind `features={{ routeFocus: … }}`. In a single-page app the
browser does not reload on navigation, so keyboard and screen-reader users get no signal that a new page appeared and
their focus stays on the link they pressed, somewhere in the old content. This feature fixes that: after every route
change it moves focus to the layout's `<main>` and announces the new document title. The default `Layout` has it on.

## When to use

- Any app that uses the March router inside a Layout: keep it on.
- Turn it off (`features={{ routeFocus: false }}`) only if you manage focus on navigation yourself, for example a
  page that focuses its own search field when it opens.

## How it works

When it starts, the feature adds a visually hidden polite live region (`aria-live="polite"`, `aria-atomic`) to the
page and loads the router in its own chunk. It then watches the router's current path:

- On the first load nothing happens: focus and the reader stay where the browser put them.
- On each later path change, in a microtask after the change, it looks up the layout's `main` region. If focus is not
  already inside `<main>`, it focuses `<main>` (which has `tabindex="-1"`, so it can take focus without becoming a Tab
  stop) with `preventScroll`, so the page does not jump. Then it writes `document.title` into the live region, which
  screen readers read out.

The title is whatever the new page wrote (a `Page` writes its `title` through the layout's `titleTemplate`). The live
region and the router watcher are removed when the layout goes away. The feature has no options.

## Example

```tsx
import { Layout, Page } from "march/ui";
import { Outlet, Link } from "march/router";

// routeFocus is on by default: after clicking "Invoices", focus moves to <main>
// and screen readers hear "Invoices · Acme".
export const App = () =>
  <Layout titleTemplate="%s · Acme" nav={<nav><Link href="/invoices">Invoices</Link></nav>}>
    <Outlet />
  </Layout>;

export const Invoices = () => <Page title="Invoices">…</Page>;
```

## Common mistakes

- Turning it off and doing nothing instead: keyboard users then start tabbing from the old link's position.
- Leaving the document title unchanged across pages: the announcement repeats the same title. Use `Page` (or set
  `document.title`) on every route.
- Using it in a Layout with no region (no `<main>` drawn): no `<main>` is in the page, so focus does not move (the
  title is still announced); give the layout a region or `framed`.
