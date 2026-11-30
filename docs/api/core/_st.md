`_st(t, parent, before, value)` is a compiler output target: it draws one dynamic text part of a template, such as the
`{$count}` in `<p>Total: {$count}</p>`, inside the template's shared effect. You never call it; you write `{expression}`
in JSX.

## The problem it solves

An `{expression}` in a template can produce text (`"Ada"`, `42`) or anything else that can be drawn: an element, an
array, `null`, a nested component. The common case, a string or number, should cost almost nothing: one text node, and
on an update one `data` assignment. `_st` gives the cheap path to text and still handles everything else.

## How it works

It is called as `t = _st(t, parent, before, value)`, where `t` is the part's own text node (null on the first call) and
`before` is the node it must sit in front of.

- **First call, text or number**: it creates one text node holding the value, inserts it, and returns it. Nothing else is
  stored on the node.
- **Later call, text or number**: it compares the new string with the one last written (read from the node once, then
  kept in a JavaScript field on the node) and writes `data` only when it differs. A change writes the text node, nothing
  else is touched.
- **Anything else** (an element, an array, `null`, a function result): the part becomes a *region*: an end comment
  marker is added after the text node, the previous content between the two is cleared, and the new value is inserted
  between them with the regular `insert`. If a region later receives text again, it goes through the same region path.

The effect that calls `_st` is the template's shared effect, so tracking is done there. The part stays in place through
all updates, which keeps the order of siblings stable.

## Parameters

- `t` — the part's text node from the last call, or `null` the first time.
- `parent` — the element that holds the part.
- `before` — the sibling to insert before (`null` for the end).
- `value` — what to draw.

## Returns

The part's text node, to pass as `t` next time.

## Example

```tsx
export function Total(props: { items: number[] }) {
  // The text part {sum} is drawn by _st: a number updates one text node; if it became an element it would still work
  const sum = props.items.reduce((a, b) => a + b, 0);
  return <p>Total: {sum}</p>;
}
```

## Common mistakes

- Using `_st` for hand-written DOM code: use `insert(parent, value, before)` (the region logic it calls) or plain
  `textContent`.
