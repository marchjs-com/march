`Else` marks the content an `<If>` shows when its condition is **false**. You write it as a child of `<If>`, next to the
"true" content.

## When to use

- Inside an `<If>`, for the "otherwise" branch: `<If when={$ready}>…<Else>Loading…</Else></If>`.
- For several alternatives, use `Switch` with `Match`; for a "nothing here" message on a list, `For`'s `fallback`.
- The same effect without `<Else>`: the `else` (or `fallback`) prop of `If`. Use that when you write `h(If, { else: … })`
  by hand or want the else branch to be a variable.

## How it works

`<Else>` is a **compile-time marker**. The March compiler finds an `<Else>` among the children of an `<If>`, takes its
children out and passes them to `If` as its `else` prop; the remaining children stay as the true branch. At runtime
`If` never sees an `Else` component. The `else` branch is lazy like any branch: it is created only when the condition is
false and is disposed when the condition becomes true again.

If `Else` is ever called as a real function, which happens when you write `h(Else, null, …)` yourself or put `<Else>`
anywhere but directly inside an `<If>`, it just **returns its children**, as if it were a fragment. It does not
become "the else of the nearest If", and nothing links it to a condition. Keep it a direct child of `If`.

## Props

- `children` — the content shown when the `<If>` condition is falsy.

## Example

```tsx
import { If, Else } from "march";

function SaveStatus(props: { error: string | null }) {
  let $saved = false;
  return <div>
    <If when={$saved}>
      <p>All changes saved.</p>
      <Else>
        <p>You have unsaved changes.</p>
        <button on:click={() => { $saved = true; }}>Save now</button>
      </Else>
    </If>
  </div>;
}
```

## Common mistakes

- Placing `<Else>` inside a `<div>` or `<Fragment>` within the `If`: only a **direct** child is recognised.
- Writing two `<Else>` in one `<If>`: the compiler reports an error (an `If` has one else branch); merge them into one.
- Using `<Else>` on its own, or inside `Switch`: it does nothing (it renders its children). Use `Switch`'s `fallback`.
