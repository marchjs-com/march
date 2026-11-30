`extend` gives existing components **new props and new behaviour** from one place, without a wrapper component. You
register an extension for a target (`Button`, a list of components, or `"*"` for every component), and from then on
every instance of the target gets it.

## When to use

- A prop that many components should accept: `track`, `testId`, a tooltip, a permission flag. Use `extend("*", ext)` or
  `extend([Button, Link], ext)`.
- Code that must run for each instance after it is drawn (attach a listener, observe size, register in a registry): the
  extension's `setup`.
- To change what one named component receives or does (default props, wrapped `onClick`, replaced output), use
  `intercept` instead: `extend("*", …)` may only add props and `setup`, and throws if the extension has `render`, `on`
  or a props function.
- Only part of the page: wrap that part in `<Extensions use={[ext]}>`. One instance opting out: `m:extend={false}`.

## How it works

`extend(target, ext)` accepts an extension made by `defineExtension` or a plain definition object (it is made into one),
and adds it to a registry. The first registration turns on a small pipeline; until then components are created exactly as
before, so an app without extensions pays nothing.

For each component created afterwards with `h()` or JSX, the pipeline picks the entries whose target matches and runs
them in `order` (lower is outer). A `"*"` extension that declares props runs only on instances that were given one of
those props, so `extend("*", track)` does not touch every `div`-like component.

The **target** is one of:

- a component (`Button`), or a list (`[Button, Link]`);
- `"*"`, every component (adds props and `setup` only);
- `{ test: (component, info, path) => boolean }`, decided by a function (`info.name` is the component's name);
- a path made with `inside(Card, Badge)` or `partOf(Button, Spinner)`, to match a component only where it stands.

The return value is a **remover**: call it to unregister the extension (new instances stop getting it; existing ones keep
what they already have). Registering from a component or an effect without calling the remover leaves it registered
for the life of the page, so register at start-up, or remove it in `onCleanup`.

## Parameters

- `target` — what the extension applies to (above).
- `ext` — an `Extension` (from `defineExtension`) or a definition object with at least a `name`.

## Returns

`() => void` that removes the registration. Calling it twice is harmless.

## Example

```tsx
import { extend } from "march";
import { Button, Link } from "march/ui";

// every Button and Link accepts `testId`, written to data-testid on the root element
const remove = extend([Button, Link], {
  name: "test-id",
  props: { testId: { type: "string", doc: "Value for data-testid." } },
  setup({ props, roots }) {
    // roots() are the instance's real elements; props is read live
    roots().forEach((el) => el.setAttribute("data-testid", String(props.testId)));
  },
});

<Button testId="save">Save</Button>;

// in a test or on hot reload
remove();
```

## Common mistakes

- Using `extend("*", …)` with `on` or `render` throws a `TypeError`: use `intercept(Component, …)` for those.
- Reading `props.testId` once in `setup` and expecting later changes: props are live, but `setAttribute` above runs once.
  Use an `effect` inside `setup` when the value must follow.
- Extensions registered after a component was created do not change it; register at start-up.
