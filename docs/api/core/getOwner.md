`getOwner` returns the **current reactive owner**: the component, effect, `<For>` row or root that is running your code
right now (or `null` when there is none). You rarely need it; it exists so code that continues *later* (after an `await`,
in a timer, in an event handler) can get back into the right owner.

## When to use

- Async code of your own: capture the owner before the `await`, then run the code that follows in it with
  `runWithOwner`, so effects, components and `onCleanup` made there are still disposed with the component.
- A library that needs to attach resources to "whoever called me".
- Not for ordinary components and effects: inside them the owner is already current, and `async function` components are
  handled by the compiler.

## How it works

March keeps one variable, the current owner, while a component function, an effect or a root runs. Everything you create
at that moment (an `effect`, a child component, an `onCleanup`, a context value from `provide`) is registered with it,
and disposed with it. A callback that runs *later* does not run inside that owner any more: the variable was reset when
the original call returned. `getOwner()` lets you hold the owner in a variable so you can step back in with
`runWithOwner(owner, fn)`.

The result is an opaque `Owner` object; do not read its fields. It is `null` at module top level and in plain timers.

## Returns

`Owner | null`.

## Example

```tsx
import { getOwner, runWithOwner, effect, onCleanup } from "march";

function Poller(props: { url: string }) {
  let $data: unknown = null;
  // the component's owner: valid while the component is alive
  const owner = getOwner();

  setTimeout(async () => {
    const res = await fetch(props.url);
    const json = await res.json();
    // back inside the component's owner: this effect and its cleanup end with the component
    runWithOwner(owner, () => {
      effect(() => { $data = json; });
      onCleanup(() => console.log("poller gone"));
    });
  }, 1000);

  return <pre>{JSON.stringify($data)}</pre>;
}
```

## Common mistakes

- Calling `getOwner()` inside the callback instead of before it: by then the owner is `null`.
- Creating effects in a timer without `runWithOwner`: they have no owner, never stop by themselves and leak.
- Using an owner after its component has been removed: the owner is already disposed; check your own "alive" flag first.
