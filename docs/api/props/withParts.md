`withParts(parts, render)` gives props to components drawn *inside* something else, without that something having to
forward them. It is what `m:parts` compiles to. For example, `<PostCard m:parts={{ Avatar: { size: "lg" } }} />` makes
every `Avatar` that PostCard draws, however deep, large, even though PostCard has no `avatarSize` prop.

## When to use

- Restyle or reconfigure the building blocks of a bigger component you do not own (every Avatar, every Button, one
  Spinner) for one place in the app: **m:parts** in JSX, **withParts** in plain JS.
- Props for one component you create yourself: just pass them normally.
- A prop for any element: `m:` props (`registerMProp`) apply to the element itself, not to parts inside.

## How it works

`parts` is a `Map` from component to a props object (`new Map([[Avatar, { size: "lg" }]])`; the JSX form
`{ Avatar: { size: "lg" } }` is compiled to this), or a function returning one (to make it live). `render` is a function
that draws the subtree; it runs now and everything created inside it is in the scope.

- Every component of a listed kind created in the scope, now or later (a list row, a branch that opens), gets the props.
- The scope props **win** over what its parent passed. When scopes are nested, the nearest one wins; scopes outer to it
  still apply for components the inner one does not list.
- Props stay live: a signal given for a part is read each time, and if `parts` was a function its latest value is used.
  `children` and event handlers (`onClick`, `on:click`) are read once by components, so they are fixed at creation.
- It reaches components created through `h()` / JSX only. A component called as a plain function is not reached.
- The scope does not leak to siblings of what `render` draws: it has its own owner.

## Example

```tsx
import { withParts } from "march/props";
import { Avatar, Button } from "march/ui";
import { PostCard } from "./PostCard";

// in JSX: every Avatar and Button drawn inside PostCard, at any depth, gets these props
const a = <PostCard post={post} m:parts={{ Avatar: { size: "lg" }, Button: { variant: "ghost" } }} />;

// the same by hand
const b = withParts(new Map([[Avatar, { size: "lg" }], [Button, { variant: "ghost" }]]), () => PostCard({ post }));
```

## Common mistakes

- Using the component's *name* as a string key in the hand-written `Map`: the key is the component function itself.
- Expecting it to reach a part that the parent renders by calling a function directly, not through JSX / `h()`.
- Overriding too much: parts win over what the parent passed, which can hide a deliberate choice inside the component.
