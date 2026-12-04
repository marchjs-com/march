`transferText(labels, loaded, total, speed, eta)` returns the parts of a transfer's numbers line as an array of
strings: the amount ("12 MB of 40 MB", or just "12 MB" when the total is unknown), the speed ("3.2 MB/s", only while
something moves) and the time left ("0:12 left", only when the speed and the estimate are known). `TransferRow` draws
its numbers line with it and `UploadQueue` writes its summary with it, so a list and its rows always say the same
thing in the same words. Use it when you draw your own row or summary (a toast, a status bar, a notification) and want
the same texts. Bytes are formatted for the current language; the time uses `formatDuration`.

## Parameters

- `labels` — a `TransferRowLabels` object or `undefined`: its `of(loaded, total)`, `speed(perSecond)` and `left(time)`
  replace the built-in, translated texts. The strings they receive are already formatted.
- `loaded`, `total` — bytes moved and bytes in all (`total` 0: unknown).
- `speed` — bytes per second (0 or less: no speed and no time left).
- `eta` — seconds left (not finite or 0: no time left).

## Example

```tsx
import { transferText } from "march/ui";
import { uploads } from "march/managers/upload";

// a status bar line for the whole queue, in the same words as the rows
function QueueStatus() {
  const q = uploads();
  return <span>{() => {
    const s = q.totals();
    return transferText(undefined, s.loaded, s.size, s.speed, s.eta).join(" · ");
  }}</span>;
}

// your own words for one part, the others stay built in
transferText({ left: (time) => `about ${time} to go` }, 12e6, 40e6, 3.2e6, 9);
```

## Common mistakes

- Passing kilobytes or megabytes: every amount is in bytes, and the function picks the unit.
- Expecting a speed while paused: pass 0 as the speed, and the speed and time left drop out of the line.
