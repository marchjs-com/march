`argsOf(props)` reads the `args` prop of a component that runs actions and always gives back an array. Components such
as `ActionButton` and `Menu` let you pass the arguments for an action in two forms: a plain array (`args={[row]}`) or
a function that returns one (`args={() => [$selected]}`). `argsOf` hides that difference: it calls the function when
there is one, returns the array when there is one, and returns `[]` when `args` is missing, `null` or `undefined`.

It is an internal building block exported for component authors. In app code you never call it: you pass `args` to
`ActionButton` or `Menu` and they call `argsOf` themselves.

## Parameters

- `props` — any object with an optional `args` field of type `Args<A>`: `A`, `() => A`, `null` or `undefined`, where
  `A` is the tuple of arguments the action expects.

## Returns

The arguments as an array of type `A`. When `args` is a function, it is called on every `argsOf` call, so reading it
inside an effect or a reactive function tracks the signals the function reads.

## Example

A component of your own that runs an action with arguments supplied the same way as `ActionButton`:

```tsx
import { argsOf, type Args, type Action } from "march/ui";

function RunLink<A extends unknown[]>(props: { action: Action<A>; args?: Args<A>; children?: unknown }) {
  // read the arguments at click time, so an accessor gives the current value
  return <a href="#" on:click={(e: MouseEvent) => { e.preventDefault(); void props.action.run(...argsOf(props)); }}>
    {props.children ?? props.action.label()}
  </a>;
}
```

## Common mistakes

- Destructuring first (`const { args } = props; argsOf({ args })`): props from JSX are getters, so destructuring
  freezes the value. Pass `props` itself.
- Calling it once at the top of a component and keeping the array: an accessor is then read only once. Call it where
  the arguments are used (on click, inside the reactive function).
