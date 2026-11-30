`onManager(pattern, fn, opts?)` listens to manager events by topic. A topic is `"<manager>:<type>"`: `"idle:idle"`,
`"session:expire"`, `"permission:change"`. It is the everyday way to react to what a manager does without holding a
reference to it, for example to show a toast when the session is about to end or to count blocked rate-limit calls.

## When to use

- You want a few events, possibly from several managers: `onManager("session:*", fn)`.
- You want everything: `onManager("*", fn)` (devtools, audit). `managerChannel.on(fn)` is the same without the filter.
- One manager and no pattern needed: `managerChannelOf("session").on(fn)`.

## Parameters

- `pattern`: an exact topic (`"session:warn"`), a prefix ending in `*` (`"session:*"`, or `"p*"` for any topic starting
  with `p`), or `"*"` for all. There is no other wildcard syntax.
- `fn(m)`: receives a `ManagerMessage` (`manager`, `type`, `detail`, `topic`, `at`).
- `opts.replay`: `true` also delivers the last 50 matching messages that were emitted before you subscribed. Default
  `false`: replayed messages are skipped.

## Returns

`off()`, which removes the listener. If you call `onManager` inside a component or effect the listener is also removed
when that owner is disposed, so you rarely call `off` yourself.

## Example

```tsx
import { onManager } from "march/managers";
import { toast } from "march/ui";

export function SessionWatcher() {
  // Warn the user when the session will end soon; removed with this component.
  onManager("session:warn", (m) => {
    const { remaining } = m.detail as { remaining: number };
    toast(`You will be signed out in ${Math.round(remaining / 1000)} s`);
  });
  return null;
}
```

## Common mistakes

- Writing `"session*"` and expecting `session:` only: it also matches a manager named `sessionX`. Use `"session:*"`.
- Forgetting `replay: true` in a panel opened late, then wondering why startup events are missing.
- Reading `detail` without a cast: it is `unknown`; each manager documents its own payload.
