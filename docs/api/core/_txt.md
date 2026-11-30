`_txt(parent, before)` is a compiler output target: it inserts an empty text node in a given place and returns it. The
compiler emits it to reserve the position of a dynamic text part (`{$count}`, `{props.label}`) so that the part's text
node keeps the right order among its siblings before the shared effect fills it in. You never call it.

## When the compiler uses it

A dynamic text sits between static siblings, for example `<p>Hello {name}, you have {n} messages</p>`. `_txt` creates the placeholder node immediately, in the
right place, so it exists before the shared effect first runs and fills it:

```js
// {x} is known to be a signal (see _acc): reserve its text node up front
const a = _acc(x);
let t = a ? _txt(parent, before) : (insert(parent, x, before, 1), null);
```

Later, `_st(t, parent, before, value)` receives that node as `t` and writes into it, so the position never changes.

## How it works

It is one DOM call: `parent.insertBefore(document.createTextNode(""), before)`. It returns the new `Text` node. The
`before` argument is a node to insert in front of, or `null` to append.

## Parameters

- `parent` — the node that will hold the text.
- `before` — the sibling to insert before, or `null`.

## Returns

The new empty text node.

## Example

```ts
import { _txt } from "march";

const p = document.createElement("p");
const end = document.createComment("end");
p.append("Total: ", end);

const t = _txt(p, end);   // an empty text node between "Total: " and the comment
t.data = "42";            // p now reads "Total: 42"
```

## Common mistakes

- Using `_txt` in app code to show text: set `textContent`, or write `{value}` in JSX, which keeps it up to date.
