`announce(text)` says something to people who use a screen reader, without moving the keyboard focus. When a list
finishes filtering ("3 results"), a form saves ("Saved") or a connection drops, sighted users see the change; a screen
reader user hears nothing unless the page speaks. `announce` does that through a pair of hidden live regions that March
creates for the whole app.

## When to use

- A result the person cannot see where it appears: result counts, "Saved", "Item added to cart", "Upload failed".
- Not for text that is already focused or part of a dialog: screen readers read those on their own.
- Not as a toast replacement: visual notifications are a separate component. Pair them if both are needed.

## Parameters

`announce(text: string, opts?: { politeness?, clearAfter? })`, returns nothing.

- `text`: trimmed; an empty string does nothing.
- `politeness`: `"polite"` (default) waits until the reader finishes its current sentence. `"assertive"` interrupts it
  (the region has `role="alert"`); use it for errors that need attention now, not for routine updates.
- `clearAfter` (ms): empty the region after this long. Default is the configured `clearAfter` (7000). `0` keeps the
  text until the next announcement.

## How it works

The first call creates two visually hidden `div`s (`aria-live="polite"` with `role="status"` and
`aria-live="assertive"` with `role="alert"`) inside the layer stack. The text is written about 50 ms after the region
is cleared, because a live region is only read when its content changes: this is also why saying the same text twice
works. The same text with the same politeness within `dedupeMs` (250 ms) is ignored, so a burst of identical updates is
read once. Each message is also added to `announcer.history()` and emitted as `announcer:announce`.

## Example

```tsx
import { announce } from "march/managers";

export function SaveButton(props: { save: () => Promise<void> }) {
  const onSave = async () => {
    try {
      await props.save();
      announce("Saved");                                   // polite
    } catch {
      announce("Saving failed. Try again.", { politeness: "assertive" });
    }
  };
  return <button on:click={onSave}>Save</button>;
}
```

## Common mistakes

- Announcing on every keystroke or every row update: the reader falls behind. Announce the summary ("12 results").
- Using `"assertive"` for routine messages; it cuts off what the person is hearing.
- Expecting the text to stay in the DOM: it is cleared after `clearAfter`, so do not use the regions as storage.
