`disposeClipboard()` shuts the clipboard manager down. The manager wraps copy and paste (text, HTML, images), the
"copied" flag for button feedback, and a short history of copies. `disposeClipboard()` stops its timer and forgets the
instance. It returns nothing.

## When to use

- Test clean-up: the copy history of one test should not show up in the next.
- Clearing what the user copied inside the app when the session ends. Note that this does not touch the operating
  system's clipboard.
- Changing `resetMs` or `historySize`: **configureClipboard** disposes for you.

## How it works

The clipboard manager keeps no document listeners of its own. `dispose` cancels the timer that turns `copied()` back to
false, and dropping the instance forgets `history()`. The system clipboard is not read or cleared. Paste handlers
you added with `onPaste(el, fn)` belong to their elements and the owner that created them, so they are not removed by
this call. The next `clipboard()` call builds a new manager with an empty history and `copied()` false.

## Example

```ts
import { clipboard, disposeClipboard } from "march/managers";

await clipboard().copy("token-123");
console.log(clipboard().history().length);  // 1

disposeClipboard();

console.log(clipboard().history().length);  // 0: a fresh instance
```

## Common mistakes

- Expecting it to clear the user's real clipboard: it only forgets March's own history.
- Keeping `const c = clipboard()` across a dispose: the old object still works but no longer matches `clipboard()`.
