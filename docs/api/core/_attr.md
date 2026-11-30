`_attr(el, tag, attr, value)` is a compiler output target: the generated code calls it to set one plain HTML attribute
such as `title`, `href`, `aria-label` or `data-id` on an element of a compiled template. Source syntax that produces it:
an attribute with an expression on a native element, for example `<a href={url} title={props.hint}>`, when the template
does not fold that attribute into its shared effect (the shared form is `_sattr`). `h()` uses the same path. In app code
you never call it.

## When to use

You do not call it. To set an attribute from your own code, use `el.setAttribute`, or write the attribute in JSX. To
bind a value that changes, pass a signal or an expression in JSX (`title={$hint}`) and the compiler wires it for you.

## How it works

`_attr` runs the value through `bindValue`: if `value` is a function (a signal, a computed, a compiler thunk) it creates
an `effect` that re-applies the attribute whenever the signals the function reads change; otherwise it applies the value
once. Applying means:

- `null`, `undefined` or `false` removes the attribute.
- `true` writes an empty attribute (`disabled=""`).
- Anything else is written as a string.
- URL attributes (`href`, `src`, `action`, `formaction`, `xlink:href`, `poster`, `cite`, `background`) go through
  `safeUrl`: relative URLs, `http(s)`, `mailto`, `tel` and `sms` pass; `javascript:` and other schemes are replaced
  with `about:blank` (and a warning in development). `data:image/...` and `blob:` URLs pass only on `img`, `image`, `a`,
  `audio`, `video` and `source`.

The effect is owned by the current component, so it is disposed with it.

## Parameters

- `el` — the element.
- `tag` — its lower-case tag name (used for the URL check).
- `attr` — the attribute name.
- `value` — a value, or a function returning one.

## Example

```tsx
export function Profile(props: { url: string }) {
  let $open = false;
  // compiled: _attr is called for href, and for title with a live thunk
  return <a href={props.url} title={$open ? "Close" : "Open"} on:click={() => ($open = !$open)}>Profile</a>;
}
```

## Common mistakes

- Expecting `false` to write `"false"`. For attributes such as `aria-expanded`, pass the string: `aria-expanded={String($open)}`.
- Passing `href="javascript:…"`: it is blocked on purpose.
