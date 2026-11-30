`defineExtension` builds an **extension**: a named, reusable description of "what should happen to components", such as
a new prop, a wrapped callback, a changed output or some code that runs once per instance. It only *describes*; nothing
changes until you register the result with `extend()`, `intercept()` or `<Extensions use>`.

Why not a wrapper component? Writing `TrackedButton` or `SmallButton` forces every call site to use the new name, and
two wrappers around the same component do not combine. An extension changes the real `Button` for the whole app (or one
part of it) from one place.

## When to use

- A prop that should exist on many components (`track="signup"`, `testId`) with the same behaviour everywhere: define an
  extension with a `props` object and a `setup`, then `extend("*", it)`.
- A rule for one component ("every Button defaults to `size="sm"`", "confirm before onClick"): an extension with a props
  function, `on` or `render`, registered with `intercept(Button, it)`.
- For a one-off in a single file you can skip `defineExtension` and pass the plain object straight to `extend` or
  `intercept`: they call `defineExtension` for you. Use it explicitly when you want a name you can share, a type for the
  props it adds, or to pass the same extension to several places.

## How it works

The definition is a plain object; `defineExtension` checks that `name` is a non-empty string, copies the object and marks
it as an extension. All fields except `name` are optional:

- `name` — unique, shown in dev tools and warnings, and used by `m:extend={["name"]}` to pick extensions per instance.
- `target` — default target when the extension is given to `<Extensions use>` (default `"*"`, every component).
- `props` — either an object of specs that **adds** props (`{ track: { type: "string", doc: "…" } }`; the component never
  sees them, they stay in the extension), or a function `(p, ctx) => changes` that **changes** the props the component gets.
  The function is reactive: it re-runs when the props it reads change, and what it returns wins over the instance's value.
- `on` — wraps callbacks: `{ onClick: (next, event, props) => … }`. `next(...)` calls the original handler; not calling it
  stops it.
- `render` — wraps or replaces the output: `(next, props, ctx) => …`; `next()` renders the component.
- `setup` — runs once per instance after it is drawn, under the instance's owner, with `roots()` (its root elements),
  `onCleanup` and `props`.
- `order` — lower numbers run outer (default `0`).

A throwing extension is reported with `console.error` and skipped; the component still renders. The type parameter keeps
the types of the props you add so `ExtensionPropsOf<typeof ext>` can add them to JSX.

## Example

```tsx
import { defineExtension, extend } from "march";
import { Button, Link } from "march/ui";

// adds `track="signup"` to Button and Link; the components themselves are untouched
const track = defineExtension({
  name: "track",
  props: { track: { type: "string", doc: "Analytics event name sent on click." } },
  setup({ props, roots, onCleanup }) {
    const el = roots()[0];
    const send = () => analytics.send(String(props.track));
    el?.addEventListener("click", send);
    onCleanup(() => el?.removeEventListener("click", send));
  },
});

extend([Button, Link], track);

// anywhere in the app
<Button track="signup">Create account</Button>;
```

## Common mistakes

- Defining and never registering it: `defineExtension` alone has no effect.
- Two extensions adding the same prop name to the same component: a dev warning says so; rename one.
- Returning a prop from a props function only on later runs: a component learns its props' names when it is made, so
  give the prop on the instance or return it on the first run.
