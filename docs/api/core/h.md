`h` is the function March's JSX compiles to, and the way to build UI **without a compiler**. `h("div", { class: "box" },
"hi")` creates a real `<div>` element; `h(Button, { variant: "primary" }, "Save")` runs a component. There is no virtual
DOM: `h` makes the actual DOM nodes, once.

## When to use

- You write March without the compiler (a plain `.js` file loaded from the CDN, a quick script, a test): `h` is how you
  describe UI.
- Generating UI from data in library code, where JSX is not available.
- In `.jsx` / `.tsx` files processed by March's compiler, write JSX instead; the compiler produces faster, more targeted
  code than hand-written `h` (it also marks which expressions are live).

## How it works

`h(type, props, ...children)`:

- **`type` is a string** → an element is created (`document.createElement`; SVG tags such as `svg`, `path`, `circle`
  use the SVG namespace, and extra SVG tag names can be added to `SVG_TAGS`). Each entry of `props` is applied by kind: an
  attribute, a property, a class value, `style`, an event (`onClick` or `on:click`), `bind:`, `ref`, and so on. `children` are
  inserted. The tags `script`, `iframe`, `object`, `embed`, `base` and `meta` cannot be created and throw: this
  is a security rule, not a bug. March never builds HTML from strings (no `innerHTML`), and URL attributes are sanitised.
- **`type` is a function** → a component. It is called **once** with a props object (live values are getters) and
  its children, inside an owner. Its result becomes the node(s). Async components show the loading content until their
  promise settles.

**Reactivity: functions are live.** A *function* in a child or attribute position becomes a live binding: only that text
node, attribute or region updates when the signals it reads change. So `h("p", null, () => count())` is a live paragraph,
while `h("p", null, count())` reads `count` once and is frozen. A signal (`count`) is itself such a function, so
`h("p", null, count)` is live too. A plain arrow function that is **not** marked reactive is treated as an event handler
when the prop name starts with `on`, and as a live child otherwise. Components receive props through getters too, so
`props.x` stays current when read inside a binding.

Children may be strings, numbers, nodes, arrays, `null`/`false` (nothing) or functions.

## Parameters

- `type` — a tag name or a component function.
- `props` — an object, or `null`. `children` may also be given here.
- `...children` — what goes inside: text, nodes, arrays, live functions. If given as arguments they win over `props.children`.

## Returns

A DOM `Element` for a tag name; for a component, whatever the component returns (usually nodes, a function, or an array).

## Example

```js
import { h, signal, render } from "march";

const count = signal(0);

const App = () =>
  h("div", { class: "counter" },
    h("p", null, count),            // the signal itself: this text updates by itself
    h("button", { onClick: () => count.update((n) => n + 1) }, "Add"),
    h("p", null, () => count() % 2 ? "odd" : "even"), // a function: re-runs when count changes
  );

render(App, document.body);
```

## Common mistakes

- Writing `h("p", null, count())`: that is a number, read once. Pass `count` or a `() => …` function.
- Writing an event as `onclick` lowercase: use `onClick` or `on:click`.
- Passing HTML in a string (`h("div", null, "<b>x</b>")`): it is shown as text, never parsed.
- Calling a component directly (`Button(props)`) instead of `h(Button, props)`: it runs without an owner and without
  extensions, `m:parts` or error context.
