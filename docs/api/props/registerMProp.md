`registerMProp(name, apply)` adds a new common prop to March. After `registerMProp("tone", (el, v) => …)`, `m:tone`
works on every native element and every component, with the same live behaviour as the built-in ones (`m:tip`,
`m:can`, `m:color`…). The list of `m:` props is open on purpose, so an app, a design system or a plugin can add its own
without changing any component.

## When to use

- A behaviour or attribute you want on *any* element or component, without every component having to declare a prop
  for it (an analytics id, a density setting, a "beta" marker): **registerMProp**.
- A prop that belongs to one component: make it a normal prop of that component instead.
- Giving props to components deeper inside: `m:parts` / `withParts`.

## How it works

`apply(el, value)` receives one DOM element and the prop's value. It is called when the prop is applied and, if the
value was a function in JSX (`m:tone={() => $level}`), again inside an effect each time the signals it reads change.
So `apply` must be safe to call repeatedly: set or remove attributes, classes or listeners based on the current value,
and handle `null` / `undefined` (the prop being removed).

- The first registration also installs the hook that lets components receive `m:` props: the component itself never
  sees them, they go to its root elements.
- Registering a name twice replaces the earlier function.
- Register before the first render that uses it. The compiler writes `mProps(…, { tone: … })` and `mProps` throws for
  a name it does not know.
- With `h()` you can pass it by hand as `h(Card, { "m:tone": "high" })`.

## Example

```ts
import { registerMProp } from "march/props";

// m:density="compact" → data-density="compact" on the element; null / undefined removes it
registerMProp("density", (el, value) => {
  if (value == null) el.removeAttribute("data-density");
  else el.setAttribute("data-density", String(value));
});

// in JSX (the value may be a signal-reading function, so it stays live):
//   <Card m:density={() => ($tight ? "compact" : null)} />
```

## Common mistakes

- Adding a listener in `apply` without removing it on the next call: it would pile up. Remember the previous one
  (a `WeakMap` per element) or use an attribute instead.
- Registering inside a component body on every render: do it once at module level.
- Putting the `m:` prefix in the name: pass `"tone"`.
