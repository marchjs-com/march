`mProps(target, props)` applies March's common `m:` props (`m:tip`, `m:can`, `m:color`, `m:reveal`…) to something that
was already rendered. You almost never write it: when you put `m:` attributes on JSX, the compiler rewrites
`<Card m:tip="Open" />` into `mProps(h(Card, …), { tip: "Open" })` for you. It exists so the same props work on every
native element **and** every component, even ones that know nothing about them, and so you can do the same from
plain JavaScript with `h()`.

## When to use

- In JSX or TSX: write the `m:` attribute; the compiler calls `mProps`. Do not call it.
- In code that builds elements by hand (`h(...)`, a library, a test): call **mProps(h(...), { … })**.
- You want a brand-new common prop: **registerMProp**. To pass props to components drawn deeper inside: `m:parts` /
  **withParts**.

## How it works

`target` is whatever `h()` returned, and `mProps` returns the same thing, so you can render the result:

- An **element**: each prop is applied to it right away.
- A **component's output** (a function, or an array): the props go to the component's root elements. A function
  (a live region such as an `<If>` branch) is followed: it is wrapped so the props are applied again to whatever it
  renders next. An array is handled item by item.
- Anything else (text, `null`) is returned untouched.

`props` is an object of names **without** the `m:` prefix. A value may be a function; then it is read inside an
effect and the prop updates whenever the signals it reads change. A plain value is applied once. The names come from
the registry: `color`, `dir`, `lang`, `theme`, `sx`, `test`, `no-select`, `can`, `tip`, `reveal` and anything you
add with `registerMProp`. An unknown name throws `March: unknown common prop m:<name>` so typos are not silent.

## Example

```ts
import { mProps } from "march/props";
import { h } from "march";
import { Card } from "march/ui";

// what `<Card m:tip="Open the project" m:can={() => user.canOpen} />` compiles to
const el = mProps(h(Card, { title: "Project" }), {
  tip: "Open the project",
  can: () => user.canOpen,       // a function: the element hides itself when it returns false
});
document.body.append(el as Node);
```

## Common mistakes

- Writing the prefix in the key (`{ "m:tip": … }`): use `{ tip: … }`. (The prefixed form belongs to props of `h()`.)
- Passing a signal's value instead of a function (`can: $ok` reads once): wrap it, `can: () => $ok`, to keep it live.
- Expecting it to reach into a component that returns a plain string: only elements receive the props.
