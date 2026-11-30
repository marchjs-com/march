`configureClipboard` sets the options of the clipboard helper: how long `copied()` stays true after a copy, and how many
copies the history keeps. Call it once at startup. The options are merged into the current ones.

## Parameters

`configureClipboard(config: Partial<ClipboardConfig>)`:

- `resetMs` (ms, default `1500`): after a successful `copy`, `clipboard().copied()` is `true` for this long and then
  returns to `false`. A new copy restarts the timer. Use it for a "Copied!" label.
- `historySize` (default `10`): how many recent copies `history()` and `last()` keep. `0` keeps none (use it when the
  copied text is sensitive, such as passwords or tokens).

## How it works

It calls `clipboardManager.configure`: the options are merged and a live helper is disposed (its timer cleared, its
history lost). The next `clipboard()` creates a new one with the new options.

## Example

```ts
import { configureClipboard, clipboard } from "march/managers";

// A password manager screen: no history of copied secrets, confirmation lasts 2 s
configureClipboard({ historySize: 0, resetMs: 2000 });

const ok = await clipboard().copy("correct-horse-battery-staple");
console.log(ok, clipboard().history());   // true []
```

## Common mistakes

- Leaving the history on for secrets: it keeps the copied text in memory for the life of the page.
- Calling it late: the existing history is discarded.
