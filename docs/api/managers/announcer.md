`announcer` is the object behind `announce`: the whole announcer API in one place. Use it when `announce(text)` is not
enough: to empty the live regions, to read the recent messages (for a devtools panel, a demo or a test), to reach the
region elements, or to shut it down. Its methods forward to the one shared instance, created on first use.

## When to use

- Say something to screen readers: `announce` (the same as `announcer.announce`).
- Clear what is pending when the page changes completely: `announcer.clear()`.
- Show "what was announced" in a debug panel or assert it in a test: `announcer.history()`, `announcer.regions()`.

## Members

- `announce(text, opts?)`: see `announce`.
- `clear()`: empties both regions and forgets the last message, so the same text announced next is not treated as a
  duplicate.
- `history()`: the recent messages, newest first, as `{ text, politeness, at }`. It is **reactive**: a list bound to it
  updates as messages arrive. The size is `historySize` (default 20).
- `regions()`: `{ polite, assertive }`, the two live region elements (creates them if needed). For tests and devtools.
- `dispose()`: cancels timers, removes the regions from the layer stack and empties the history. The next `announce`
  creates everything again.

## Example

```tsx
import { announcer, announce } from "march/managers";

announce("Cart updated");

export function AnnouncementLog() {
  return (
    <ul>
      {/* history() is reactive and newest first */}
      <For each={() => announcer.history()}>
        {(item) => <li>{item().politeness}: {item().text}</li>}
      </For>
    </ul>
  );
}

// In a test
announcer.clear();
announce("Saved");
await new Promise((r) => setTimeout(r, 80));          // the text lands ~50 ms later
expect(announcer.regions().polite?.textContent).toBe("Saved");
```

## Common mistakes

- Reading `regions().polite.textContent` right after `announce`: the text is written after a short timer.
- Calling `announcer.dispose()` to "reset" between messages. Use `clear()`; `dispose` removes the regions entirely.
