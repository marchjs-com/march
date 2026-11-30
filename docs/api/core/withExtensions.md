`withExtensions(use, render)` runs `render` and applies a list of extensions **only to the components created inside it**.
Global `extend` / `intercept` change a component everywhere in the app; this is the scoped version: "inside this part of
the page, every Button defaults to small and reports clicks", while the rest of the page is untouched. The JSX form is
the `<Extensions use={…}>` component, which calls this function.

## When to use

- A section of a page, one route, a preview or a widget that needs different defaults, tracking or behaviour than the
  rest of the app.
- Library code that should not leak its tweaks into the host app.
- Tests that want an extension active for one render only.
- An app-wide change: `extend` / `intercept` at startup.
- One instance: give it the props directly or opt out/in with `m:extend`.

## How it works

`withExtensions` registers the list in a **scope** stored in the context of the current owner and calls `render()` right
away. Every component created below it, now or later (a lazy branch, an `<If>` opening), passes through the scope's
extensions in addition to the global ones and the scopes of outer `withExtensions` calls, which stack up. Siblings and
what is drawn outside the scope never see it. The scope ends with its owner (the component or branch that called it).

- Each item of `use` is an extension (`defineExtension(...)`, applied to its own `target`, `"*"` by default) or a pair
  `[target, extension]` such as `[Button, smallButtons]` or `[inside(Card, Badge), track]`. A plain definition object is
  accepted and defined for you.
- `use` may also be a function returning the list (or `null`). It is read each time a component is created, so components
  created later see the current list; components already created keep what they were made with.
- A live function the render returns at the top (a region) is created here too, so what it draws later is also inside
  the scope.
- A throwing extension is skipped; it does not break the page.

## Parameters

- `use` (`readonly (Extension | [ExtensionTarget, Extension])[] | () => list | null | undefined`): the extensions to
  apply.
- `render` (`() => T`): creates the content. It runs immediately, once.

## Returns

`T`: whatever `render` returns (nodes, or the nodes of a live region).

## Example

```tsx
import { withExtensions, defineExtension } from "march";
import { Button } from "march/ui";

// an extension that makes buttons small unless the instance says otherwise
const compact = defineExtension({
  name: "compact-buttons",
  target: Button,
  props: (p) => ({ size: p.size ?? "sm" }),
});

function Sidebar() {
  // only the buttons inside the sidebar are small
  return withExtensions([compact], () => (
    <aside>
      <Button>Rename</Button>
      <Button variant="danger">Delete</Button>
    </aside>
  ));
}
```

## Common mistakes

- Expecting the extensions to reach components created **after** `render` returned from outside its subtree: only what is
  created inside counts.
- Using a global `extend` for something meant to be local: it affects the whole app, including other scopes.
- Calling it with no owner (top level of a module): development builds throw "provide() needs a component or root"; call
  it inside a component or `render`.
- Forgetting that `"*"` targets cannot change callbacks or render: use named components with `intercept` for that.
