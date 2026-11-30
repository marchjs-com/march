`outletRoute(name)` tells you what a named outlet is showing right now: the target (its path, params, query and meta)
or `null` when the outlet is empty. It is reactive, so it can drive other parts of the screen.

## When to use

- Highlight the row whose detail is open in a side panel, or show a "Close" button only when the panel has content:
  **outletRoute**.
- Opening and closing the outlet: `openOutlet()`. Showing its page: `<Outlet name="…">`.
- The main page's route: `route()`, `path()` or `params()`.

## How it works

Each named outlet (and `"modal"`) has a signal that holds what it shows. `outletRoute("aside")` reads it, so inside JSX
or an effect it re-evaluates when the panel opens, closes or switches to another path. The value is a target object
`{ path, params, query, meta, route }` of the outlet's own route table, or `null`. Asking for an outlet that nothing
ever opened returns `null` and creates its slot.

## Example

```tsx
import { outletRoute, openOutlet } from "march/router";
import { Button } from "march/ui";

function UserRow(props: { id: number; name: string }) {
  // the row is marked while its detail is open in the aside outlet
  const open = () => outletRoute("aside")?.params.id === String(props.id);
  return <li class:active={open()}>
    <Button variant="link" on:click={() => openOutlet("aside", `/users/${props.id}`)}>{props.name}</Button>
  </li>;
}
```

## Common mistakes

- Comparing `params.id` to a number: params are strings.
- Reading it once outside a tracked scope: it will not update. Read it inside JSX, `computed` or an effect.
