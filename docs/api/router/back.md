`back()` goes one entry back in the history, exactly as the browser's Back button does. It is for a "Back" or "Cancel"
button inside your page, so people return to where they came from instead of to a fixed address.

## When to use

- A Back / Cancel / Close button on a detail page or a form: **back()**.
- A fixed destination ("always go to the list"): `navigate("/list")`. `back()` leaves the app if the person opened the
  page directly and there is nothing earlier in the history.
- Closing a modal route: `closeModal()`, which also handles the case where the modal was opened directly.

## How it works

`back()` calls `history.back()` of the router's address: the page's own history, or the list of a `memoryHistory()` when
the router was created with one. The router then handles the change the same way it handles the browser button: it
shows the earlier page, restores its scroll position and runs the `beforeLeave` checks first. If a check says no, the
address is put back and the person stays. It returns nothing; the page changes a moment later, not synchronously.

## Example

```tsx
import { back } from "march/router";
import { Button } from "march/ui";

function EditUser(props: { save: () => Promise<void> }) {
  return <form on:submit={(e: Event) => { e.preventDefault(); void props.save(); }}>
    {/* ... fields ... */}
    <Button type="submit" variant="primary">Save</Button>
    {/* back to wherever the person came from */}
    <Button on:click={back}>Cancel</Button>
  </form>;
}
```

## Common mistakes

- Using it as "go to the parent page": it follows the history, not the route tree. Use `navigate()` for that.
- Reading the route right after the call: the change happens after the browser (or memory history) reports it.
- Calling it before `createRouter()` when the router uses `memoryHistory()`: without a router `back()` uses the
  browser's history.
