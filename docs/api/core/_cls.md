`_cls(el, value)` is a compiler output target: it binds the `class` of one element in a compiled template. The compiler
emits it for `class={…}` (or `className`) on a native element whose class is not folded into the template's shared
effect (that cheaper form is `_scl` or `_scls`). `h()` uses it too. In app code you write `class` in JSX and never call
`_cls`.

## When to use

Not by hand. In JSX use `class={…}` or `class:name={cond}`. The value can be a string, an array or an object, like
everywhere in March.

## How it works

`_cls` passes the value to `bindValue`: a function (signal, computed, compiler thunk) gets its own `effect` that rewrites
the class whenever it changes; any other value is applied once. The class is built by `setClass`:

- a string is written as is;
- an array contributes every truthy entry (`["a", cond && "b"]`);
- an object contributes every key whose value is truthy (`{ active: $on, big: false }`);
- `null` / `undefined` writes an empty class;
- classes from `sx` (March's style prop) are appended, so `class` and `sx` can sit on the same element.

`setClass` writes with `setAttribute("class", …)` and skips the write when a plain string has not changed.

## Parameters

- `el` — the element.
- `value` — a class value or a function returning one.

## Example

```tsx
export function Row(props: { name: string }) {
  let $selected = false;
  // class={…} compiles to _cls (or the shared form); the object form toggles classes by key
  return (
    <li class={{ row: true, "is-selected": $selected }} on:click={() => ($selected = !$selected)}>
      {props.name}
    </li>
  );
}
```

## Common mistakes

- Building a class string by hand and then also using `class:name` on the same element: `class:name` toggles one class
  through `classList`, and a later whole-class write may replace it. Choose one style per element.
- Putting a style string in `class`: use `sx`, a class, or the `style` object (string styles are not allowed).
