`intercept` changes what a **named component** receives and what it does, without editing it and without a wrapper
component: its props, its callbacks and its output. It is the tool for rules such as "every Button is small by default",
"ask before this onClick runs" or "wrap every Card in a frame".

## When to use

- Change defaults or force values for one component or a list: `intercept(Button, { name, props: (p) => … })`.
- Wrap or block callbacks: the `on` field.
- Wrap, decorate or replace the rendered output: the `render` field.
- Only add new props or run code after a component is drawn, on many components: `extend` is the lighter tool, and it
  accepts `"*"`. `intercept` takes only named components, a `{ test }` or a path (`partOf`, `inside`), never `"*"`.

## How it works

`intercept(target, def)` registers an extension like `extend` does (see `defineExtension` for every field), but allows
`on`, `render` and a props function. An instance goes through the pipeline in this order:

1. **Props function** `(p, ctx) => changes`. `p` is a live view of the instance's props, so reading `p.size` is tracked.
   What you return is merged over the props and wins; props you do not return stay as the instance gave them. The function
   re-runs when what it reads changes, and the component still receives live props (it is not called again, only its
   bindings update). Listeners, `ref`, `bind:` and children are read once.
2. **`on` wrappers**: `{ onClick: (next, event, props) => … }`. `next()` runs the original handler (with the same
   arguments unless you pass others); not calling it blocks it. You may call it later (after a `confirm`).
3. **`render`** `(next, p, ctx) => …`: `next()` renders the component and returns its output; return it, wrap it, or return
   something else entirely.
4. **`setup`** after the output exists.

With several interceptors on the same component, lower `order` runs outer. If an interceptor itself throws, it is logged
and skipped and the component renders as if it were not there; an error thrown by the component or the original
handler is not hidden and goes up as usual.

It returns a function that unregisters it. Only components created afterwards are affected.

## Parameters

- `target` — a component, a list of components, `{ test: (component, info, path) => boolean }`, or a path from
  `inside(...)` / `partOf(...)`.
- `def` — an extension definition (`{ name, props?, on?, render?, setup?, order? }`) or one from `defineExtension`.

## Returns

`() => void`: unregisters the interceptor.

## Example

```tsx
import { intercept } from "march";
import { Button } from "march/ui";

intercept(Button, {
  name: "small-buttons",
  // default to "sm" unless the instance chose a size; stays live if the prop is a signal
  props: (p) => ({ size: p.size ?? "sm" }),
  on: {
    // ask first for destructive buttons, then call the original handler
    onClick: (next, event, p) => {
      if (p.variant === "danger" && !confirm("Are you sure?")) return;
      return next();
    },
  },
});

<Button variant="danger" on:click={() => removeProject()}>Delete</Button>;
```

## Common mistakes

- Writing a `SmallButton` component instead: it changes only the places that use the new name, and wrappers do not stack.
- Forgetting to return `next()`'s result in `on` or `render`: the original result is lost.
- Passing `"*"`: it throws. Use `extend("*", …)` for props and `setup`, or a `{ test }` target.
- Expecting a props function to add a prop name that appears only on a later run; give it on the instance or return it on
  the first run.
