`Match` is one **branch** of a `<Switch>`: a condition plus the content to show if that condition is the first true one.
It is only meaningful inside `Switch`; on its own it draws nothing.

## When to use

- Inside `<Switch>`, once per alternative: loading / error / data / empty; the current tab; the step of a wizard.
- Two alternatives only: `If` with `<Else>` is shorter.
- One condition and no alternatives: `If`.

## How it works

`Match(props)` does not render. It returns a small **descriptor** object, `{ __match: true, when, children }`, with `when`
and `children` as lazy getters over the props. `Switch` collects these descriptors from its children, evaluates each `when`
in order and renders the **first one that is truthy**; later Matches are not even evaluated once one is true. Its `children`
are created only for the Match that wins, and are disposed when another Match wins.

`when` may be a value, a signal or a function. **Known issue in this version:** unlike `If`, a function child
`(value) => content` does **not** receive the truthy `when` value (Match hands its children to Switch through a wrapper
that drops the argument), although the prop's JSDoc promises it. Read the value again inside the content instead, as in
the example below.

Anything in a `Switch` that is not a `Match` is ignored.

## Props

- `when` — the condition (value, signal or function). Required. The first truthy `Match` in the `Switch` is shown.
- `children` — the content shown while this Match wins. (A function form is meant to receive the truthy value; see the
  known issue above.)

## Example

```tsx
import { Switch, Match } from "march";

function Status(props: { state: "loading" | "error" | "ready"; items: string[] }) {
  return <Switch fallback={<p>Unknown state</p>}>
    <Match when={props.state === "loading"}><p>Loading…</p></Match>
    <Match when={props.state === "error"}><p class="error">Something went wrong.</p></Match>
    {/* read the value again inside: the function form does not receive it in this version */}
    <Match when={props.items.length > 0}>
      <ul>{props.items.map((i) => <li>{i}</li>)}</ul>
    </Match>
  </Switch>;
}
```

## Common mistakes

- Using `Match` outside a `Switch`: you get a descriptor object, not content, and nothing is drawn.
- Wrapping Matches in a `<div>` or another component inside the `Switch`: `Switch` looks at its direct children.
- Listing a broad condition first (`when={true}`): it always wins and later Matches are never reached; put the most
  specific first, or use `fallback` for "everything else".
