`_sattr(el, tag, attr, value)` is a compiler output target: it sets one plain attribute from inside a template's shared
effect. It is the "shared effect" twin of `_attr`: same result, no effect of its own. You never write it.

## When the compiler uses it

A compiled element tree gathers its dynamic class, attribute and text parts into one `effect` so that a row of a list
costs one computation instead of one per part. For `<a href={url} title={tip}>` the generated effect contains
`_sattr(a, "a", "href", url)` and `_sattr(a, "a", "title", tip)` next to the other parts. `_attr`, by contrast, creates
its own effect for a value that is a function.

Write your template normally:

```tsx
export function Link(props: { url: string; tip: string }) {
  // title and href are two parts of one shared effect (_sattr); no extra effect per attribute
  return <a href={props.url} title={props.tip}>Open</a>;
}
```

## How it works

`_sattr` does exactly what `_attr` does when it applies a value, without the `bindValue` step: it calls the shared
`setAttr`.

- `null`, `undefined` and `false` remove the attribute.
- `true` writes an empty attribute.
- Anything else is written as a string.
- URL attributes (`href`, `src`, `action`, `formaction`, `xlink:href`, `poster`, `cite`, `background`) are checked by
  `safeUrl`; unsafe schemes such as `javascript:` become `about:blank` (with a development warning).

Tracking is done by the surrounding effect: whatever signal the expression `value` reads while the effect runs becomes
a dependency of that effect. When one of them changes the effect runs again, but with `_rd()` and a per-part mask the
compiler skips parts that never read a signal.

## Parameters

- `el` — the element.
- `tag` — its lower-case tag name (used for the URL check).
- `attr` — the attribute name.
- `value` — the current value, already read (not a function).

## Common mistakes

- Calling `_sattr` outside a compiled template's effect: it does not subscribe to anything, and it does not wrap a
  function value. Use JSX attributes, or `_attr` / `effect` for hand-written code.
