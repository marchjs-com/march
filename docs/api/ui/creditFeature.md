`creditFeature` is the built-in layout feature behind `features={{ credit: … }}`: it adds the small "Developed with
March and 💗" line (the `MadeWithMarch` component) to the layout. If the layout has a `footer`, the line goes at the end
of the footer; otherwise it sits in a page corner. It is off by default.

## When to use

- A site or app that wants to credit March without placing the line by hand on every page.
- A credit with your own sentence, link or heart: render `<MadeWithMarch text={…} />` yourself where it should go; the
  feature only offers `variant` and `corner`.

## How it works

When it starts, the feature chooses the place: the layout's `footer` region when there is one and no `corner` was
given, else the given `corner`, else `bottom-start`. It adds an empty wrapper there (order 100, so it comes after the
other controls of a corner) and, after the first paint, loads `MadeWithMarch` in its own chunk and renders it inside.
The sentence is one translated message, so the word order follows the page language, and the link points to the
March site. The line is removed when the layout goes away.

## Options

- `variant` — `"small"` (default here: compact and muted), `"text"` (a plain line) or `"badge"` (a bordered pill).
- `corner` — `"bottom-start"`, `"bottom-end"`, `"top-start"` or `"top-end"`. Giving a corner places the line there even
  when the layout has a footer.

## Example

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";

// With a footer: the credit is added at the end of it.
export const SiteLayout = () =>
  <Layout footer={<p>© 2026 Acme</p>} features={{ credit: true }}>
    <Outlet />
  </Layout>;

// Without a footer: a badge in the bottom-end corner.
export const AppLayout = () =>
  <Layout features={{ credit: { variant: "badge", corner: "bottom-end" } }}>
    <Outlet />
  </Layout>;
```

## Common mistakes

- Setting `corner` and expecting the line in the footer: a corner always wins. Leave `corner` out to use the footer.
- Expecting `"text"` by default because `MadeWithMarch` defaults to it: the feature defaults to `"small"`.
