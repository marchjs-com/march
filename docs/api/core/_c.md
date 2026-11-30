`_c(Comp, props, ...children)` is a compiler output target: it creates a component for a JSX tag such as `<Card title="x">…</Card>`.
You do not write it. The compiler uses `_c` instead of `_cp` in two cases: the tag has a spread (`<Card {...rest}>`), or
the code is compiled for type checking (`march check`), where props must stay plain values so that TypeScript can check
them against the component's parameter type. Its signature `_c<P>(Comp, props: P | null, ...children)` is generic for
the same reason: a wrong prop in JSX becomes a type error. In app code, build components by writing JSX.

## When to use

Never by hand. If you must create a component without JSX (a plugin, a test), call `h(Card, { title: "x" }, child)`; it
goes through the same path as `_c`.

## How it works

`createComponent` copies the props object into a new one and makes it live:

- A getter in the object stays a getter, so `props.title` is read again each time the component uses it.
- A function value that is a compiler thunk (reactive but not a signal) becomes a getter. Event props (`onClick`,
  `on:click`) and `children` are kept as they are.
- `bind:value={$x}` becomes a getter `value` plus a setter function `setValue` (a prop named `bind:foo` gives `foo`
  and `setFoo`). It throws in development when the value is not a signal.
- Children become `props.children`: one child as is, several as an array; children the compiler wrapped with
  `lazyChildren` are created only when the component reads `props.children`.

Then the component function is called once, untracked, under the current owner (or under a new root when there is none).
If it returns a promise (an async component) a placeholder is shown until it settles. If extensions are installed
(`extend`, `intercept`), they may replace the component or its props first.

## Parameters

- `Comp` — the component function.
- `props` — its props object; `null` means none.
- `children` — the child nodes or thunks.

## Returns

Whatever the component returns: a node, text, an array, or a function that renders a reactive region.

## Example

```tsx
import type { Component } from "march";

const Card: Component<{ title: string; children?: unknown }> = (props) => (
  <section><h2>{props.title}</h2>{props.children}</section>
);

// You write this (a spread forces _c):
export const view = (rest: { title: string }) => <Card {...rest}>Body</Card>;
// The same thing written by hand with h(), which goes the same way:
//   h(Card, { title: "x" }, "Body")
```

## Common mistakes

- Destructuring props in the component's parameter list (`({ title }) => …`): it reads the value once and loses
  reactivity. Read `props.title` where it is used.
- Calling `_c` and `_cp` interchangeably: `_cp` expects a props object that is already live (getters), `_c` builds one.
