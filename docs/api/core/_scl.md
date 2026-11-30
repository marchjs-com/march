`_scl(el, value, prev)` is a compiler output target: the fastest way to write a `class` inside a template's shared effect.
The compiler emits it for `class={…}` on an element where nothing else touches the class (no `sx`, no `class:name`).
You never call it; you write `class` in JSX.

## How it works

A class that is a string is by far the commonest case, for example a row's `class={$selected ? "row on" : "row"}`. For
that case `_scl` avoids all DOM reads: the compiler keeps the last string it wrote in a variable (`prev`), and `_scl`
compares the new string with it in JavaScript. If they are equal it does nothing. If they differ it calls
`setAttribute("class", value)`. It returns the string, which the compiler stores as the new `prev`.

For anything that is not a string (an array, an object, `null`) `_scl` falls back to `setClass`, which builds the class
text from the truthy array items or object keys. It then returns `undefined`, so the next run always writes (there is
no remembered string to compare to).

```js
// generated, simplified: one shared effect keeps `k` between runs
_k1 = _scl(el, "a " + (props.on ? "x" : ""), _k1);
```

The other forms: `_scls` (same job without the memory; used when the element can have other class sources) and `_cls`
(its own effect for a function value).

## Parameters

- `el` — the element.
- `value` — the class: a string, an array, an object, or null.
- `prev` — what the previous call returned (`unknown`; `""` the first time in generated code).

## Returns

The string that was written, to be passed as `prev` next time, or `undefined` when the value was not a string.

## Example

```tsx
export function Row(props: { id: number; selected: number }) {
  // compiled with _scl: while the string stays "row on" or "row", no DOM read or write happens
  return <li class={props.id === props.selected ? "row on" : "row"}>{props.id}</li>;
}
```

## Common mistakes

- Combining `class` and `sx` on one element expecting `_scl` to merge them: the compiler picks `_scls` (which keeps the
  `sx` classes) in that case, so just write both props.
