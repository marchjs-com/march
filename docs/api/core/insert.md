`insert` puts **any renderable value** into a DOM node: text, numbers, elements, arrays, and functions (which become live
regions that update themselves). It is the function `h()` and the compiled JSX use for children. Call it yourself when you
need to put March content into an element you did not create with JSX: a third-party widget's container, a `contentEditable`
area, a portal root, a slot.

## When to use

- You have a plain DOM element (from a library, `document.querySelector`) and want to fill it with March content.
- You write a custom renderer or a low-level helper that appends children.
- For a whole app, use `render(() => <App />, container)`, which also creates the owner and returns a dispose function.
- Inside a component, return JSX; you do not need `insert`.

## How it works

`insert(parent, value, before = null, owned?)` appends `value` into `parent`, before the node `before` (the end when
`null`):

- **string, number, bigint** → a text node.
- **`null`, `undefined`, `true`, `false`** → nothing.
- **a DOM node** → inserted as is (a `DocumentFragment` inserts its children).
- **an array** → each entry is inserted in order, recursively.
- **a function** → a **live region**. March runs it in an effect and keeps whatever it returns in place. While the result is
  text, one text node is updated in place; when it becomes nodes, an array or nothing, an empty comment marks the end of the
  region, and the nodes between the markers are replaced on each change. This is how `{count()}` or `{cond ? <A/> : <B/>}`
  works in JSX.
- anything else is shown as text, with a development warning ("cannot render value").

The live region's effect is created under the **current owner**, so call `insert` while an owner exists (inside a component
or `render`); the region and its markers are removed when that owner is disposed. Without an owner, nothing will clean the
region up. Nodes that leave the page finish their leave transitions first.

## Parameters

- `parent` — the node to insert into (usually an Element or fragment).
- `value` — what to insert (above).
- `before` — a child of `parent` to insert before; `null` (default) appends.
- `owned` — internal: set by the compiler when the region lives in an element its own owner made, so it does not register
  its own removal.

## Returns

`void`.

## Example

```tsx
import { insert } from "march";

// a container created outside March, e.g. by a charting library
const tooltipHost = document.querySelector("#tooltip") as HTMLElement;

function TooltipFiller(props: { text: string; count: number }) {
  // the text is live: it updates when props.text or props.count change
  insert(tooltipHost, () => `${props.text} (${props.count})`);
  // March content goes in as well
  insert(tooltipHost, <strong>!</strong>);
  return null;
}
```

## Common mistakes

- Passing the result of a read instead of a function: `insert(el, count())` writes the current number once. Use
  `insert(el, count)` or `() => count()` for a live region.
- Calling `insert` outside any owner and never cleaning: the region leaks. Use `render()` or call it inside a component.
- Using it to parse HTML: strings are always text; March has no HTML-string insertion.
