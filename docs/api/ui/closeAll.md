`closeAll()` closes every open dialog and drawer at once, from the topmost down. Use it when the context the dialogs
belonged to is gone: the person signs out, the session expires, the router moves to a different area of the app, or
a test needs a clean page between cases.

## How it works

Every dialog frame (`<Dialog>`, `<Drawer>`, `openDialog()`, `openDrawer()`, `confirm()`, `prompt()`, `askReason()`)
registers itself on one shared stack while it is open. `closeAll()` walks a copy of that stack from the top and asks
each entry to close, exactly as if the person had dismissed it:

- An imperative dialog resolves its promise with its dismiss value: `confirm()` → `false`, `prompt()` and `askReason()`
  → `null`, `openDialog()` → `dismissValue` (default `undefined`).
- A declarative `<Dialog>` or `<Drawer>` gets its `onClose` called. It closes only if your `onClose` sets its `open`
  signal to `false`; one without `onClose` stays open.

It ignores `dismissable: false`: a dialog that the person cannot dismiss is still asked to close. Popovers, menus and
toasts are not on this stack and are not touched (use `toast.clear()` for toasts).

## Returns

Nothing (`void`). The promises of imperative dialogs resolve as the dialogs close; `await` them where they were opened.

## Example

```tsx
import { closeAll, toast, Button } from "march/ui";

function SignOutButton(props: { signOut: () => Promise<void> }) {
  const onSignOut = async () => {
    // pending confirm() / prompt() calls resolve false / null, so their callers stop
    closeAll();
    toast.clear();
    await props.signOut();
  };
  return <Button variant="ghost" on:click={onSignOut}>Sign out</Button>;
}
```

## Common mistakes

- Expecting it to close a `<Dialog>` that has no `onClose`: the component cannot change your `open` signal itself.
- Calling it to close only the current dialog: it closes all of them. Call that dialog's own `close` (or set its
  `open` signal) instead.
