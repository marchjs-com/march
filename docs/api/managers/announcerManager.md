`announcerManager` is the lifecycle handle of the announcer. Like every March manager, the announcer is one shared
instance, created lazily on first use and configured globally; `announcerManager` is the object that holds that
instance. App code normally uses `announce` and `announcer`, and sets options with `configureAnnouncer`.

## When to use

- Saying something: `announce`. Reading history or clearing: `announcer`. Options: `configureAnnouncer`.
- Checking whether the announcer has started, reading the resolved configuration, or getting the raw instance in a test:
  `announcerManager`.

## Members

- `name`: `"announcer"`, the prefix of its manager events (`announcer:start`, `announcer:announce`,
  `announcer:dispose`).
- `get()`: the instance, created now if needed, in its own reactive root (not owned by the caller's component).
- `alive()`: whether an instance exists.
- `config()`: current options merged with defaults: `clearAfter` 7000, `historySize` 20, `dedupeMs` 250.
- `configure(partial)`: merge options; a live instance is disposed (its regions removed) and the next use builds a
  new one.
- `dispose()`: shut it down; the next use starts again.

## Example

```ts
import { announcerManager, announce, onManager } from "march/managers";

// Every announcement is also a manager event: log them for support
onManager("announcer:announce", (m) => console.debug("spoken:", m.detail));

announce("Profile saved");
console.log(announcerManager.alive());  // true: created by the first announce
console.log(announcerManager.config()); // { clearAfter: 7000, historySize: 20, dedupeMs: 250 }
announcerManager.dispose();             // regions removed; the next announce() recreates them
```

## Common mistakes

- Keeping `announcerManager.get()` in a variable across a `configure` call: that instance is disposed.
- Using `dispose()` to clear text; it removes the regions and the history. Use `announcer.clear()`.
