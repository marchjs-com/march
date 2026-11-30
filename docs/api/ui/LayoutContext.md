`LayoutContext` is the context object through which a `Layout` hands its API (`LayoutApi`) to everything rendered
inside it. Its default value is `null`, which is what a component outside any Layout sees. Each Layout provides its
own API when it renders, so the nearest one wins: a Layout nested in another (an embedded demo, a preview pane) gives
its children its own regions and corners.

## When to use

In app code, read it with **`useLayout()`**: it is the same lookup with a shorter name and the right return type.
Use `LayoutContext` directly only when you need the context object itself:

- To hide the surrounding layout from a subtree, for example a sandbox that must not add buttons to the app's
  corners: render it under `<LayoutContext.Provider value={null}>`.
- To give a subtree a fake layout in a test or a story: provide an object that implements `LayoutApi`.

## How it works

It is a plain March `context<LayoutApi | null>(null)`. `Layout` calls `provide(LayoutContext, api)` during its setup;
`useContext(LayoutContext)` walks up the owner tree from the current component. That walk only works while a
component is being set up (not inside an event handler or after an `await`), which is the same rule as `useLayout()`.

## Example

```tsx
import { LayoutContext, useLayout } from "march/ui";
import { Playground } from "./playground";

// A sandbox: the components inside see no Layout, so Page and useLayout() do not touch the app's frame.
function Sandbox(props: { children?: unknown }) {
  return <LayoutContext.Provider value={null}>{props.children}</LayoutContext.Provider>;
}

function Inside() {
  const layout = useLayout(); // null under the Sandbox
  return <p>{layout ? "in a layout" : "standalone"}</p>;
}

export const Demo = () => <Sandbox><Inside /><Playground /></Sandbox>;
```

## Common mistakes

- Reading the context in a handler: there is no current owner there, so you get `null`. Read it during setup.
- Expecting a `Page` under `<LayoutContext.Provider value={null}>` to use the outer layout: with no layout it brings a
  default `Layout` of its own.
