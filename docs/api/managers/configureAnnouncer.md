`configureAnnouncer` sets the options of the announcer: how long a spoken message stays in the live region, how many
messages `history()` keeps, and how close together identical messages are ignored. Call it once at startup; the options
are merged into the current ones.

## Parameters

`configureAnnouncer(config: Partial<AnnouncerConfig>)`:

- `clearAfter` (ms, default `7000`): the region is emptied this long after the text appears, so a reader that reaches
  the region later does not read stale text. `0` keeps the text. A single call can override it with
  `announce(text, { clearAfter })`.
- `historySize` (default `20`): how many messages `announcer.history()` keeps, newest first.
- `dedupeMs` (ms, default `250`): the same text with the same politeness inside this window is ignored, so a burst of
  identical updates is read once. `0` disables it.

## How it works

It calls `announcerManager.configure`, which merges the options and disposes a live announcer (the regions are removed
and the history is emptied). The next `announce` builds a new one with the new options. Configure before the first
announcement to avoid dropping anything.

## Example

```ts
import { configureAnnouncer, announce } from "march/managers";

// A chat app: keep messages longer and remember more of them
configureAnnouncer({ clearAfter: 12000, historySize: 100, dedupeMs: 0 });

announce("New message from Ada");
```

## Common mistakes

- Calling it after the app has started announcing: the live regions are rebuilt and the history is lost.
- Setting `dedupeMs: 0` for something that fires in a loop; the reader will repeat the message many times.
