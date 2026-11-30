`disposeDirty()` shuts the unsaved-changes manager down. That manager watches which parts of the app have unsaved edits
and warns the user before the tab closes or a route changes. `disposeDirty()` turns those warnings off, forgets every
entry, and returns nothing.

## When to use

- Test clean-up: a test that marked a draft dirty must not make the next navigation ask "Leave without saving?".
- After a successful "save and leave" flow where you want a guaranteed clean slate.
- Changing `warnOnUnload`, `guardRoutes` or `confirm`: **configureDirty** disposes for you.

## How it works

It removes the browser `beforeunload` listener, the router `beforeLeave` guard, and the reactive effect that reports
`dirty:change`. The tracked and marked entries lived in the instance, so they are dropped with it, and forms that are
still mounted are **not protected any more** until they call `dirtyState().track(...)` again on the new instance.
The next `dirtyState()` call creates a new manager with the current config and no entries.

## Example

```ts
import { dirtyState, disposeDirty } from "march/managers";

dirtyState().mark("draft", "Draft note");
console.log(dirtyState().any());   // true: closing the tab would warn

disposeDirty();                    // no more tab warning, no router question

console.log(dirtyState().any());   // false: a new, empty instance
```

## Common mistakes

- Calling it on a screen that still has a form open: the form silently loses its protection.
- Using it instead of `dirtyState().clean(id)` or saving the data: dispose is for the whole service.
