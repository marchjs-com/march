`_cp(Comp, props)` is a compiler output target: it creates a component for an ordinary JSX tag such as
`<Card title={$name} on:save={save}>child</Card>`. This is the normal path; `_c` is used only for spreads and type
checking. You do not write `_cp`: JSX does.

## When to use

Never by hand. Write JSX. To create a component from plain code, use `h(Comp, props, ...children)`.

## How it works

The difference from `_c` is where the work happens. For `_cp` the compiler already wrote the props object the way the
component reads it, so at run time nothing is copied or converted:

```js
// <Card title={$name} on:save={save}>Hi {$n}</Card> compiles to roughly:
_cp(Card, {
  get title() { return $name(); },         // a live prop is a getter
  "on:save": save,                         // events stay plain functions
  get children() { return ["Hi ", () => $n()]; },  // children are a getter too
});
```

A getter means the component reads the current value each time it touches `props.title`. When the component reads it
inside an effect or a text part, that part depends on `$name` and updates alone. Because the compiler produces `get`
members and `bind:` pairs (`get value()` plus `setValue`) directly, `_cp` skips the copying that `_c` does, which keeps
the code smaller and faster.

`_cp` then calls the component once, untracked, under the current owner (a new root when there is none). An async
component returns a promise and is replaced by a loading placeholder until it settles. When extensions are installed
(`extend`, `intercept`) the call goes through them and the props pass through the compatible slow path.

## Parameters

- `Comp` — the component function.
- `props` — the ready props object (getters for live values, `children` getter).

## Returns

What the component returns.

## Example

```tsx
// Card.tsx: a component reads props lazily
export function Card(props: { title: string; children?: unknown }) {
  return <section><h2>{props.title}</h2>{props.children}</section>;
}

// Usage: <Card title={$name}>…</Card> becomes _cp(Card, { get title() { return $name(); }, … })
export function Page() {
  let $name = "Ada";
  return <Card title={$name}>Welcome</Card>;
}
```

## Common mistakes

- Destructuring `props` in the parameter list: the getter is read once and the component stops following `$name`.
- Reading `props.children` twice and expecting the same nodes: it is a getter and builds them each time. Read it once
  and keep the result.
