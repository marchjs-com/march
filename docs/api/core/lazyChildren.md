`lazyChildren` marks a function as **"these are a component's children, create them only when read"**. It is a building
block the compiler writes into your code; app code almost never calls it. It is documented because you will see it in
compiled output and in the source of libraries.

## When to use

- In app code: **never**. Write children in JSX as usual; the compiler does this for you.
- When you hand-write `h(Component, props, thunk)` and want the component to receive `children` as a lazily created
  getter, wrap the thunk: `h(Card, null, lazyChildren(() => h("p", null, "hi")))`.
- Library authors who build components with `h()` and want the same laziness the compiler gives JSX.

## How it works

Component children can be expensive or must be created inside the right owner (a dialog body, an `<If>` branch). So March
does not create them when the component is called; it hands the component a function and creates the content when the
component reads `props.children`.

`lazyChildren(fn)` sets a hidden flag on `fn` and returns the same function. When `createComponent` builds the props for a
component and the only child is a flagged function, it defines `props.children` as a **getter** that calls `fn` each time it is
read (and unwraps a one-element array to its element). So the content is created where the component renders it: under
that owner, and again every time it reads `props.children`. That is why AI_INSTRUCTIONS says "read `props.children` once,
where you render it".

An unflagged function child is passed as an ordinary value: for a component it is just `props.children` as a function
(usually rendered as a live region), and may be created in the wrong place.

## Parameters

- `fn` — `() => unknown`, creating the children.

## Returns

`fn`, unchanged except for the hidden flag; the same type.

## Example

```tsx
import { h, lazyChildren } from "march";

// a component that renders its children only while open
function Panel(props: { open: boolean; children?: unknown }) {
  // props.children is a getter: the content is created here, when read
  return () => (props.open ? h("section", null, props.children) : null);
}

// what the compiler writes for <Panel open={…}><Chart /></Panel>:
const el = h(Panel, { open: true }, lazyChildren(() => h(Chart, null)));
// Chart is not created until Panel reads props.children (and not at all while closed)
```

## Common mistakes

- Wrapping children in `lazyChildren` in a `.jsx` file: the compiler already does it, leaving two layers.
- Reading `props.children` several times in a component: each read creates the content again (and runs `Chart` again).
  Read it once, where you render it.
- Expecting it to cache: it only delays creation; it does not memoise.
