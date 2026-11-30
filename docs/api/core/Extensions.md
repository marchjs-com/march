`<Extensions use={[…]}>` turns extensions on **only for the components drawn inside it**. The rest of the page is
untouched. It is the scoped version of `extend`: instead of changing a component app-wide, you change it for one area
(a settings panel, a preview, a tenant's branded section).

## When to use

- A theme or behaviour that should apply to one region: small buttons inside a dense table, tracking only on the
  marketing pages, test ids only inside an embedded preview.
- Extensions that depend on state: `use` may be a function; it is read whenever a component is created in the scope.
- App-wide behaviour: use `extend` / `intercept` at start-up instead.
- One instance that should ignore an extension even inside the scope: give it `m:extend={false}` (or
  `m:extend={["only-this-name"]}` to allow a few by name).

## How it works

`Extensions` is the component form of `withExtensions(use, render)`. It provides the list through the owner tree
(context), so a component created below it, now or later (inside `<If>` or `<For>`, after a click), finds the scope and
runs through the pipeline with those extensions on top of the global ones. Nothing is registered globally and nothing
is left behind: the scope ends with the owner. Scopes nest: an inner `<Extensions>` adds to the outer one.

Each item of `use` is either:

- an extension (from `defineExtension`, or a plain definition): it applies to its own `target` (default `"*"`, every
  component, adding props and `setup` only); or
- a pair `[target, extension]` to choose the target here: `[Button, smallButtons]`.

`use` may be a list or a function returning a list (or `null`). The function is read each time a component is created inside the scope, so
components created later use the then-current list; components already drawn are not redrawn.
The same rules as `extend` apply to the targets: `"*"` extensions only add props and `setup`; `on` and `render` need
named components.

`children` are rendered inside the scope. If they are a live region at the top, the component draws it into a fragment
first so what it draws later is inside the scope too.

## Props

- `use` — the extensions active here (see above). Required.
- `children` — the content the extensions apply to.

## Example

```tsx
import { Extensions, defineExtension } from "march";
import { Button, Card } from "march/ui";

const compact = defineExtension({
  name: "compact",
  target: Button,
  props: (p) => ({ size: p.size ?? "sm", variant: p.variant ?? "ghost" }),
});

function Settings() {
  return <div>
    {/* inside: Buttons default to small and ghost */}
    <Extensions use={[compact]}>
      <Card><Button>Save</Button><Button>Reset</Button></Card>
    </Extensions>
    {/* outside: untouched */}
    <Button>Help</Button>
  </div>;
}
```

## Common mistakes

- Putting the extension outside and expecting it to change components created elsewhere: only what is created inside
  the scope is affected.
- Expecting `use` changes to restyle components that are already on screen: they keep what they were created with.
- Using `on` or `render` with `"*"` inside `use`: it throws; give a named component target.
