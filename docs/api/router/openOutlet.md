`openOutlet(name, to)` shows a page in a named outlet (a side panel, a detail pane), or closes it with `null`. The
choice is written into the address as `?~name=/path`, so it survives a reload, works with Back and can be shared.

## When to use

- Opening or closing a named `<Outlet name="aside" />` from code: **openOutlet**. In markup, `<Link outlet="aside"
  href="/users/7">` does the same on click.
- The page itself changes: `navigate()`.
- A page over the current one: the modal route (`navigate(to, { modal: true })`), not a named outlet.

The outlet must be declared in `createRouter({ outlets: { aside: { "/users/:id": loader } } })`; a path that matches no
route in that table shows nothing.

## How it works

It is `setQuery({ ["~" + name]: to }, { replace })`: the other query keys stay, `null` removes the key, and the router
reads `?~aside=` back and loads the matching page into the outlet. `replace` (default `false`) decides whether the
change adds a history entry (Back closes the panel again) or replaces the current one. The promise resolves once the
navigation has finished.

## Example

```tsx
import { openOutlet, Outlet } from "march/router";
import { Button } from "march/ui";

function Users(props: { users: { id: number; name: string }[] }) {
  return <div class="split">
    <ul>
      <For each={props.users}>{(u) =>
        <li><Button variant="link" on:click={() => openOutlet("aside", `/users/${u().id}`)}>{u().name}</Button></li>}
      </For>
    </ul>
    {/* shows the page for ?~aside=/users/7; empty when closed */}
    <Outlet name="aside" empty={<p>Select a user</p>} />
    <Button on:click={() => openOutlet("aside", null)}>Close panel</Button>
  </div>;
}
```

## Common mistakes

- Opening an outlet that is not in the `outlets` option: the address changes but nothing shows.
- Expecting `replace` to default to `true` as in `setQuery`: here it defaults to `false`.
