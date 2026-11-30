`_scls(el, value)` is a compiler output target: it writes an element's `class` from inside a template's shared effect,
for classes that `_scl` cannot optimise. You never call it; you write `class` in JSX.

## When the compiler uses it

`_scl` remembers the last string and skips equal writes, which is only valid when nothing else changes that element's
class. When the element also has an `sx` prop, `class:name` toggles, an `m:` common prop, or a static `class="…"` next to the
dynamic one, the compiler emits `_scls`. It always calls `setClass`, with no memory:

- a string is written as is (when the element carries no `sx` classes);
- an array contributes its truthy entries; an object contributes its truthy keys;
- `null` and `undefined` give an empty class;
- the `sx` classes of the element are appended at the end, so `class={…}` and `sx={…}` combine.

## How it works

It is one line: `setClass(el, value)`. The effect that contains it is the template's shared effect, so tracking is done by
that effect, not by `_scls`. Compare the other forms:

| helper | own effect | remembers last | used for |
|---|---|---|---|
| `_scl` | no | yes | a lone string class |
| `_scls` | no | no | class mixed with `sx` or other sources |
| `_cls` | yes, for function values | no | class bound outside the shared effect |

## Parameters

- `el` — the element.
- `value` — a string, array, object or null.

## Example

```tsx
export function Tag(props: { on: boolean }) {
  // class and sx on one element: compiled with _scls so the sx classes are kept
  return <span class={{ tag: true, on: props.on }} sx={{ px: 2 }}>New</span>;
}
```

## Common mistakes

- Assuming an object with a falsy value removes a class set elsewhere with `class:name`: `setClass` rewrites the whole
  `class` attribute. Do not mix whole-class writes with `class:name` for the same name.
