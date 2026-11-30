`dirtyManager` is the handle behind `dirtyState()`: the manager object `defineManager` produced for the "unsaved
changes" service. You call `dirtyState()` to track and ask about unsaved work; you use `dirtyManager` to control the
service: set up its warnings at startup, check whether it is running, or shut it down.

## When to use

- Turning the leave warnings on or off for the whole app: `dirtyManager.configure({ warnOnUnload: false })` (the same
  as `configureDirty`).
- Replacing the "Leave without saving?" dialog with your own: `dirtyManager.configure({ confirm: (items) => … })`.
- Asking whether the service exists without starting it: `dirtyManager.alive()`.
- Tracking forms and drafts: **dirtyState()**, which is `dirtyManager.get()`.

## How it works

A `Manager<DirtyState, DirtyConfig>` named `"dirty"`.

- `config()` returns `{ warnOnUnload, guardRoutes, confirm }` (defaults `true`, `true`, `null`).
- `get()` creates the service on first call. Creating it registers the browser's `beforeunload` listener (when
  `warnOnUnload`) and a router `beforeLeave` guard (when `guardRoutes`).
- `configure(partial)` disposes a live instance, so **everything tracked or marked so far is forgotten**: the entries
  live inside the instance. Configure once, before any component calls `dirtyState().track(...)`.
- `dispose()` removes both guards and stops the change reporting. Entries are dropped with the instance.

## Example

```ts
import { dirtyManager, dirtyState } from "march/managers";
import { openSaveDialog } from "./dialogs";

// startup: use our own dialog, which lists what is unsaved and offers "Save and leave"
dirtyManager.configure({
  confirm: async (items) => {
    const choice = await openSaveDialog(items.map((i) => i.label));
    if (choice === "save") await dirtyState().saveAll();
    return choice !== "stay";
  },
});

// later, anywhere
dirtyState().mark("draft", "Draft note");
console.log(dirtyManager.alive()); // true
```

## Common mistakes

- Calling `configure` after forms have started tracking: their entries disappear and the leave guard stops covering them.
- Switching `warnOnUnload` off and expecting router navigation to stop asking: that is `guardRoutes`.
- Disposing in a component's cleanup: the manager is app-wide, other screens still depend on it.
