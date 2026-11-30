`Fragment` groups several sibling nodes **without adding a wrapper element** to the page. A component must return one
thing; when you want to return a heading, a paragraph and a button side by side, you wrap them in a `Fragment` instead of a
`<div>` that would change your layout.

## When to use

- A component returns more than one root node and an extra `<div>` would break layout (table rows, flex or grid children,
  list items).
- You need a single value to pass to something that expects one (`<If>` children, a conditional branch).
- In JSX you can write the short form `<>…</>`, which the compiler turns into a `Fragment`.
- A single element needs no fragment. Do not use `Fragment` just to add a key or a class: it has no element to hold them.

## How it works

`Fragment(props)` simply returns `props.children`. Nothing is created: no element, no comment node, no owner. The children
are inserted into whatever contains the Fragment as if they had been written there. Because props are lazy getters, the
children are created when the Fragment is read, which happens when the parent renders it.

Since it is a normal function, `Fragment` works with `h()` too: `h(Fragment, null, a, b)`. It is also what the extension
system treats as plumbing: `partOf(Button, Spinner)` sees through a Fragment (and `If`, `For`, `Switch`, `Dynamic`), because
a Fragment is not a visible part.

## Props

- `children` — the nodes to render without a wrapper. Any renderable value: elements, text, arrays, live regions.

## Example

```tsx
import { Fragment } from "march";

// returns three siblings: they land directly inside the <tbody> that renders <Row />
function Row(props: { name: string; email: string }) {
  return <>
    <td>{props.name}</td>
    <td>{props.email}</td>
    <td><button on:click={() => alert(props.name)}>Contact</button></td>
  </>;
}

// the same without the short form, e.g. from hand-written code
const same = (props: { name: string }) => <Fragment><td>{props.name}</td></Fragment>;
```

## Common mistakes

- Passing `key`, `class` or event props to a Fragment: it has no element, so they have nowhere to go.
- Wrapping a single element in a Fragment: unnecessary; return the element.
- Expecting to find "the fragment" in the DOM: it leaves no trace, and its children are separate siblings, so
  `ref`-style access to a parent for the whole group does not exist.
