`extensions` (lower case) is the **inspection and tooling object** for the extension system. It does not register
anything for your app (that is `extend`, `intercept`, `<Extensions>`); it lets tools, tests and a devtools panel see
what is registered and what ran on a given element. Do not confuse it with the `<Extensions>` component.

## When to use

- A test needs a clean slate: `extensions.clear()` in `afterEach`.
- A devtools or Properties panel lists extensions or shows why a button looks the way it does.
- A production build shortens function names and a tool needs the real component names: `extensions.name(...)`.

## Members

- `extensions.list()` — every registration (not the built-in `m:` ones): `{ name, target, scope: "global" | "scoped",
  order, does, props }`. `does` lists `"adds"` (declared props), `"props"` (a props function), `"on"`, `"render"` and
  `"setup"`. It is reactive: reading it inside an effect or a binding refreshes when registrations change. Scoped
  extensions appear once they have been used inside an `<Extensions>`.
- `extensions.of(el)` — what ran on the component whose root is `el`, or on the nearest ancestor element that is a
  component root: `{ component, steps: [{ name, did, before?, after? }] }`. For a props step, `before` and `after` are
  snapshots of the props with their current values. Returns `undefined` if no extension ran. Traces are recorded in
  development builds.
- `extensions.within(root)` — the same for every component in `root` (itself included), as an array.
- `extensions.clear()` — remove every global extension, keeping the built-in `m:` members and `m:parts`; scoped history
  is cleared too. Components already drawn keep what they got.
- `extensions.name(components)` — give names to components (`extensions.name({ Button, Card })`, or a whole module
  `extensions.name(await import("march/ui"))`: every export that starts with a capital letter). Needed when a bundler
  minifies function names, so `{ test }` targets, traces and `list()` show `Button`, not `t`.
- `extensions.propsOf(component)` — the props global extensions add to that component, grouped by extension: for a
  Properties panel that lists them. Reactive.

## Example

```tsx
import { extensions, extend } from "march";
import { Button } from "march/ui";

// in a test: start clean, register, inspect, clean up
afterEach(() => extensions.clear());

test("track is applied to Button", () => {
  extend(Button, { name: "track", props: { track: { type: "string" } } });
  const el = document.createElement("div");
  render(() => <Button track="a">Go</Button>, el);

  console.log(extensions.list().map((e) => e.name));          // ["track"]
  console.log(extensions.of(el.querySelector("button"))?.steps); // [{ name: "track", did: [...] }]
});
```

## Common mistakes

- Calling `extensions.clear()` in app code: it also removes extensions other modules registered. Use it in tests, and
  keep the remover returned by `extend` / `intercept` for app code.
- Expecting `of(el)` to return data in a production build: traces are development-only.
