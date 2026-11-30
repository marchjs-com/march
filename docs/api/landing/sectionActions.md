`sectionActions(actions, size)` turns a list of call-to-action objects into ready-made Buttons. It is what `SectionHead`
uses for its `actions` prop and what `Pricing` uses for each plan's `cta`. Writing a call to action as data
(`{ label: "Start", href: "/start" }`) keeps pages short and consistent, and this function is the one place that decides
which button each object becomes.

## When to use

- You are building your own landing block that takes the same `actions` data as SectionHead: **`sectionActions`**.
- You render a button row by hand in JSX: write `<Button>` directly.
- In page code you rarely call it; you pass the array to `SectionHead`, `Hero`, `CtaBand` or `Pricing`.

## Parameters

- `actions` — an array of `SectionAction` objects and / or nodes, a single node, or `undefined`. A `SectionAction` is
  `{ label, href?, onClick?, variant?, icon?, iconEnd? }`.
- `size` — Button size, `"sm"`, `"md"` (default) or `"lg"`.

## Returns

An array of nodes (empty for `undefined`). A ready node (anything with `nodeType`) is passed through untouched. Every
action object becomes a `Button` with the given `size`, `href`, `onClick`, `icon` / `iconEnd` and the `label` as its
content. The **variant** is the object's `variant` if present; otherwise the first item is `"primary"` and all others
`"secondary"`. The position counts nodes too, so a ready node first makes the first object `"secondary"`.

## Example

```tsx
import { sectionActions } from "march/landing";

function Banner() {
  const buttons = sectionActions([
    { label: "Start free", href: "/signup" },                    // primary (first)
    { label: "Talk to sales", href: "/contact" },                // secondary
    { label: "Watch demo", variant: "ghost", onClick: () => console.log("demo") },
  ], "lg");
  return <div class="banner"><h2>Ship faster</h2><div class="banner-actions">{buttons}</div></div>;
}
```

## Common mistakes

- Expecting the size to follow a signal: the buttons are created once for the `size` you pass.
- Mixing nodes and objects and expecting the first object to be primary: the first *item* (node or object) decides.
- Putting JSX in `label` and relying on a plain string for accessibility: use a text label, or add an icon plus text.
