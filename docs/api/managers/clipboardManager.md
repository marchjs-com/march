`clipboardManager` is the lifecycle handle of the clipboard helper. The helper is one shared instance, created lazily on
first use; `clipboardManager` holds it. Application code calls `clipboard()` to copy, read and paste and
`configureClipboard()` to set options.

## When to use

- Copy, read, paste, `copied()` feedback: `clipboard()`. Options: `configureClipboard`.
- Checking whether the helper has started, reading its options, or resetting it in a test: `clipboardManager`.

## Members

- `name`: `"clipboard"` (events `clipboard:start`, `clipboard:copy`, `clipboard:read`, `clipboard:paste`,
  `clipboard:error`, `clipboard:dispose`).
- `get()`: the instance (what `clipboard()` returns), created now if needed.
- `alive()`: whether it exists.
- `config()`: `{ resetMs: 1500, historySize: 10 }` merged with your options.
- `configure(partial)`: merge options. A live instance is disposed: the pending `copied()` timer is cleared and the
  next `clipboard()` starts with an **empty history**.
- `dispose()`: shut it down; the next use starts again.

## Example

```ts
import { clipboard, clipboardManager, configureClipboard } from "march/managers";

configureClipboard({ resetMs: 3000, historySize: 0 });   // show "Copied!" for 3 s, keep no history

await clipboard().copy("hello");
console.log(clipboardManager.alive());                   // true
console.log(clipboardManager.config().resetMs);          // 3000
```

## Common mistakes

- Reusing an old `clipboard()` result after `configureClipboard`: that instance is disposed; call `clipboard()` again.
- Using `dispose()` to clear the history; `clipboard().clearHistory()` does only that.
