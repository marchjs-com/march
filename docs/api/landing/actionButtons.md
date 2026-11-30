`actionButtons` turns a plain list of call-to-action descriptions into real `Button` elements. It is the small helper
`Hero` uses to draw its buttons: a thin wrapper around `sectionActions` (the helper `SectionHead`, `CtaBand` and
`Pricing` use) that defaults the buttons to the large size a hero needs.

You write the actions as data (`{ label, href }`) and get buttons back; you do not build each `Button` by hand, and the
same "the first one is the main action" rule applies everywhere on the page.

## When to use

- You are building your own landing block (a custom hero, a banner) and want the same buttons the built-in blocks draw:
  call `actionButtons(actions)` and put the result in your markup.
- You need buttons in the `sm` size: use `sectionActions(actions, "sm")` from the same subpath; `actionButtons` accepts
  `"md"` and `"lg"` only.
- You are rendering one fixed button: write `<Button>` directly; the helper pays off for a list.

## How it works

It maps every entry of the list:

- An entry that is already a DOM node (a `Button` you made, an `<a>`, a search box) is passed through unchanged.
- Any other entry is a `SectionAction`: `{ label, href?, onClick?, variant?, icon?, iconEnd? }`. It becomes a `Button`
  with that label. `href` makes it a link-button, `onClick` is the click handler, `icon` / `iconEnd` are drawn before /
  after the label.
- The `variant` of an entry wins when you give one. Without it, the **first** entry is `primary` and every other entry is
  `secondary`, so a row of actions always has exactly one main button.

The result is an array you can place straight into JSX children; it is computed once, when called.

## Parameters

- `actions` — the list (`readonly (SectionAction | Node)[]`), or `undefined` (you get an empty array).
- `size` — `"lg"` (default) or `"md"`. Passed to every generated button.

## Returns

An `unknown[]` of button elements and the nodes you passed through, ready to be used as children.

## Example

```tsx
import { actionButtons } from "march/landing";
import { arrowRight } from "march/icons";

function Banner() {
  return <aside class="banner">
    <h2>Ship your first screen today</h2>
    <div class="banner-actions">
      {actionButtons([
        // first entry: primary button, navigates to /start
        { label: "Get started", href: "/start", iconEnd: arrowRight },
        // later entries are secondary unless you set a variant
        { label: "Watch the demo", onClick: () => console.log("demo") },
        { label: "Delete everything", variant: "danger", onClick: () => console.log("nope") },
      ], "md")}
    </div>
  </aside>;
}
```

## Common mistakes

- Expecting the helper to be reactive: the list is read once. For a changing list, wrap the call in a function child
  (`{() => actionButtons($actions)}`).
- Passing a string: only `SectionAction` objects and real DOM nodes are accepted; a bare string is treated as an action
  object and renders an empty button.
- Using it for the buttons of `Hero`, `CtaBand` or `Pricing`: those blocks already call it; give them the `actions` prop.
