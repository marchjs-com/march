`partOf(A, B)` describes "the `B` that is a **direct part** of an `A`" and returns a target you give to `extend` or
`intercept`. It lets an extension change only one component's own inner part (the `Spinner` that `Button` draws for
`loading`) without touching every other `Spinner` in the app. It returns a target description, not a remover: the
function you call afterwards (`extend(...)` / `intercept(...)`) returns the remover.

## When to use

- Restyling or re-configuring a part inside a component from the outside: `Button`'s `Spinner`, `Dialog`'s close button,
  `Card`'s `Avatar`, without writing a wrapper component.
- Only the component's **own** part. A `Spinner` that someone placed inside the Button's label is not its part.
- Every `B` somewhere inside `A`, at any depth: `inside(A, B)`.
- One instance only: `m:parts` or props on that instance.

## How it works

March keeps the **path** of each component instance: the chain of components that created it (not the DOM, so a part moved
into a portal still counts). `partOf(A, B)` matches an instance of `B` whose **nearest creating component is `A`**. Plumbing
components (`Fragment`, `If`, `Else`, `Try`, `For`, `Switch`, `Match`, `Await`, `Dynamic`, `Portal`) are not part of the
chain, so `partOf(Button, Spinner)` still matches a Spinner that Button draws inside an `<If>`.

- Needs at least **two steps**; a single one throws `TypeError` ("inside() / partOf() take at least two steps").
- Chains and lists work: `partOf(Toolbar, Button, Icon)` is an Icon directly in a Button directly in a Toolbar; a step may be a
  list `[Card, Dialog]` (either) or `"*"` (any component).
- The target applies to extensions that add props or setup (`extend`) and to interceptors (`intercept`). The `"*"`
  restriction still holds: only adding props / setup, never callbacks or render.
- Calling `partOf` has no effect by itself; nothing is registered until the target is used.

## Parameters

- `...steps` (`(Component | Component[] | "*")[]`): the chain from outer to inner. The last step is the component that
  is changed. Two or more are required.

## Returns

`PathTarget`: `{ steps, direct: true }`, to pass as the first argument of `extend` / `intercept`.

## Example

```tsx
import { intercept, partOf } from "march";
import { Button, Spinner } from "march/ui";

// every Button's own spinner is small; a Spinner anywhere else is untouched
const remove = intercept(partOf(Button, Spinner), {
  name: "button-spinner",
  props: () => ({ size: "sm" }),
});

// later, to undo it
remove();
```

## Common mistakes

- Using it to reach a part two levels down: `partOf(Dialog, Spinner)` fails when a `Button` sits between them; use
  `inside(Dialog, Spinner)` or a three-step chain.
- Passing one argument: it needs both the owner and the part.
- Expecting the DOM tree to matter: only which component created which does.
- Relying on it for a component that is not drawn through `h()` / JSX: calling the component function directly bypasses
  the path.
