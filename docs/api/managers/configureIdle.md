`configureIdle` sets how long a person may do nothing before the app calls them idle. The idle manager (`idle()`)
watches pointer, keyboard, wheel, touch, scroll and focus events; after `timeout` milliseconds without any of them,
`idle().idle()` turns true. The session and presence managers are built on it, so configuring idle also changes when a
session stops extending and when a user shows as "idle".

## When to use

- The 60-second default is wrong for your app: a dashboard on a wall screen needs minutes, a banking app may want a
  shorter wait.
- You count other events as activity (for example `mousemove` on a canvas app) or want hidden tabs to be idle at once.
- To pause idle detection during a long upload or video, do not reconfigure: call `idle().pause()` and `resume()`.

## How it works

`configureIdle(config)` merges the options and disposes the live manager: its timer and document listeners are removed
and callbacks registered with `onIdle` / `onActive` / `onActivity` are cleared. The next `idle()` call starts a fresh
instance. Activity is throttled, so a flood of pointer moves costs one update per `throttle` ms.

## Parameters

- `config.timeout` — ms without activity before `idle()` becomes true. Default `60000`.
- `config.events` — DOM event names that count as activity, listened to on the document in the capture phase. Default
  `pointerdown`, `pointermove`, `keydown`, `wheel`, `touchstart`, `scroll`, `focusin`. The list replaces the default.
- `config.throttle` — activity is handled at most once per this many ms. Default `250`.
- `config.hiddenIsIdle` — `true`: a tab that becomes hidden is idle at once. `false` (default): it becomes idle only
  after `timeout`, and returning to the tab counts as activity.

## Returns

Nothing (`void`).

## Example

```ts
import { configureIdle, idle } from "march/managers";

// Idle after 5 minutes; a hidden tab counts as idle straight away
configureIdle({ timeout: 5 * 60_000, hiddenIsIdle: true });

idle().onIdle(() => player.pause());
idle().onActive((idleFor) => console.log(`back after ${idleFor} ms`));
```

## Common mistakes

- Configuring after `onIdle` callbacks were added: they are cleared; register them again.
- Passing `events` with only your custom event: scrolling and typing then stop counting.
