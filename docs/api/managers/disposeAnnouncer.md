`disposeAnnouncer()` shuts the announcer down. The announcer is the pair of invisible live regions that lets screen
readers hear messages like "Saved" or "3 results" without moving focus. `disposeAnnouncer()` removes those regions from
the page and forgets the instance. It returns nothing.

## When to use

- Test clean-up, so the hidden regions and the message history of one test do not reach the next.
- Removing an embedded app from a page that stays open.
- Changing options (`clearAfter`, `historySize`, `dedupeMs`): **configureAnnouncer** does this for you.

## How it works

When an instance is alive it cancels the pending clear timers, closes the layer that holds the two regions (`polite`
and `assertive`, in the `fx` layer band) so they leave the DOM, and empties the history. Messages that were still
waiting for their short delay are not read. The next `announce(...)` creates a fresh instance and fresh regions;
there is no "stopped" state to recover from. Without a live instance the call does nothing.

## Example

```ts
import { announce, announcer, disposeAnnouncer } from "march/managers";

announce("Saved");
console.log(announcer.history().length); // 1

disposeAnnouncer();                      // regions removed from the page, history gone

announce("Saved again");                 // a new instance and new regions are created
console.log(announcer.history().length); // 1 again, not 2
```

## Common mistakes

- Disposing while a message is being announced and expecting it to finish: the regions are removed at once.
- Calling it when the page changes route: the announcer is app-wide and cheap; leave it running.
