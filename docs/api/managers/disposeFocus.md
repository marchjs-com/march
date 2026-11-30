`disposeFocus()` shuts the focus manager down. The focus manager tracks whether the user is moving with the keyboard
(to show focus rings), keeps focus traps for dialogs, and remembers where focus should return. `disposeFocus()` removes
its document listeners and ends every active trap. It returns nothing.

## When to use

- Test clean-up: a trap left open by one test would pull focus in the next.
- Removing an embedded app from a page that stays open.
- Changing `markRoot`: **configureFocus** disposes for you.

## How it works

It removes the document listeners (`keydown`, `pointerdown`, `mousedown`, `focusin`), empties the stack of traps and removes
the `data-m-focus-visible` attribute from `<html>`. Traps are dropped **without** giving focus back: unlike `release()`,
nothing is restored, so focus stays wherever it is. Elements keep working as ordinary DOM; only the containment and the
keyboard/pointer detection stop. Rovers created with `focus.roving(...)` belong to the owner that created them and are
not touched. The next `focus.visible()` or `focus.trap()` call creates a new manager.

## Example

```ts
import { focus, disposeFocus } from "march/managers";

const release = focus.trap(dialogEl);   // Tab now stays inside the dialog
console.log(focus.trapped());           // true

disposeFocus();                         // trap ended, no focus restore

console.log(focus.trapped());           // false: a new instance with no traps
release();                              // harmless: it belongs to the old instance
```

## Common mistakes

- Using it to close a dialog's trap: call that trap's `release()` (it also restores focus).
- Calling it from a dialog's cleanup: it ends traps of every other open dialog too.
