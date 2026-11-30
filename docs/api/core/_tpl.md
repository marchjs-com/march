`_tpl(spec)` is a compiler output target: it makes a template for a native element tree. When you write a JSX tree such as
`<li class="row"><b>{name}</b> <span>{n}</span></li>`, the compiler pulls out everything that never changes into a
`spec`, builds it once, and clones it for every use. You never call `_tpl`.

## Why templates

Creating DOM node by node with `createElement` and `setAttribute` for each new row is slow. Cloning an existing node
(`cloneNode(true)`) is much faster. So each compiled element tree becomes a spec array and one cloneable node. Only the
dynamic parts (the `{name}`, a bound `class`) are wired afterwards.

## How it works

`_tpl(spec)` returns a function `make(wire?)`.

- `spec` is `[tag, [[attr, value]…], ...children]`, where a child is a text string or a nested spec: `["li",
  [["class","row"]], ["b", []], " ", ["span", []]]`. It holds only static parts: tags, static attributes and static text.
- The first call to `make()` builds the node with DOM calls (no HTML string, so no parsing and no CSP issue) and keeps
  it. Every call returns a fresh `cloneNode(true)` of that node.
- `wire(root)`, if given, is called with the clone. The compiler's wire function finds the dynamic parts by walking
  `firstChild` / `nextSibling` and attaches the effects, events and props.
- The template is remembered per document: if the code runs in another document (an iframe, a test), it is built again
  for that one.

## Parameters

- `spec` — the static description of the tree.

## Returns

A function `(wire?: (root: Element) => void) => Element` that returns a new clone with its dynamic parts wired.

## Example

```tsx
export function Row(props: { name: string; n: number }) {
  // _tpl(["li",[["class","row"]],["b",[]]," ",["span",[]]]) is built once; each Row call clones it, then wires
  // {props.name} and {props.n} into the clone.
  return <li class="row"><b>{props.name}</b> <span>{props.n}</span></li>;
}
```

## Common mistakes

- Putting user input into a `spec` by hand: a spec is trusted structure; user data must reach the DOM through
  `{expression}` text parts, which write text nodes and so cannot inject markup.
- Mutating the original node: it is private to `_tpl`; you only ever see clones.
