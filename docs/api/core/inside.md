`inside` builds a **partial target** for `extend` and `intercept`: "every `B` that is drawn somewhere inside an `A`". It
lets an extension apply to a component only where it stands, instead of everywhere.

## When to use

- Style or change a part of a bigger component without affecting the same part elsewhere: the `Spinner` inside a
  `Button`, the `Badge` inside a `Toolbar`.
- Choose `partOf` instead when only the component's **own** direct part should match (not parts of its children).
  `inside(Button, Spinner)` also matches a spinner in a Button's nested content.

## How it works

`inside(...steps)` returns a path object (`{ steps, direct: false }`); nothing is registered. At least two steps are
required (`inside(Button)` throws a `TypeError`). The **last step is the component the extension applies to**; the
earlier steps are the ancestors it must be inside, in order, with any depth in between.

Each step is a component, a list of components (either one matches) or `"*"` (any component). Steps chain:
`inside(Toolbar, Button, Icon)` means an `Icon` in a `Button` in a `Toolbar`.

The path is the chain of **components that created the instance**, not the DOM tree. A part rendered into a portal
(a dialog drawn elsewhere in the document) still counts as inside the component that created it. Control flow
(`If`, `For`, `Switch`, `Try`, `Dynamic`, `Portal`, `Fragment`) is skipped: it is plumbing, not a part.

Using a path target makes March keep the component ancestry for each instance, which costs a little per component;
that is switched on only when a path target is registered.

## Parameters

- `...steps` — two or more `PathStep`s: a component, a readonly list of components, or `"*"`.

## Returns

A `PathTarget` to pass as the target of `extend` or `intercept`.

## Example

```tsx
import { intercept, inside } from "march";
import { Button, Spinner } from "march/ui";

// only spinners drawn inside a Button become small; other spinners are untouched
intercept(inside(Button, Spinner), {
  name: "button-spinner-small",
  props: () => ({ size: "sm" }),
});

<Button loading>Saving</Button>; // small spinner
<Spinner />; // normal spinner
```

## Common mistakes

- Giving a single step: it needs two or more.
- Expecting DOM nesting to decide: a component drawn into a portal still follows the component that created it.
- Using `inside` when you meant the immediate part: use `partOf`.
