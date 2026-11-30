`disposeWindow()` makes this tab leave the group of open tabs: it tells the other tabs goodbye, closes the broadcast
channel, stops the heartbeat and removes its visibility and focus listeners. The other tabs update their `count()` and
`leader()` at once.

## When to use

- In tests, so channels and intervals do not stay open between cases.
- When the part of the app that coordinates tabs is shut down on purpose, for example after sign-out.
- To change the channel name, heartbeat or ttl, use `configureWindow(...)`; it disposes for you.

## How it works

`appWindow()` creates a tab object with a random id and a `BroadcastChannel`; every `heartbeat` ms it sends "I am here"
and drops tabs that stayed silent longer than `ttl`. The oldest tab is the `leader()`. The manager is a lazily created
singleton made by `defineManager`. Disposing stops the interval, sends a `bye` message (so the others do not wait for
the ttl to notice), closes the channel, removes the `visibilitychange`, `focus`, `blur` and `pagehide` listeners, clears
the handlers registered with `on()`, forgets the instance and emits `window:dispose` on the `managers` channel.

The next `appWindow()` call creates a new tab identity (a new `id` and a new `since`), so it starts as the newest tab,
not the oldest. If this tab was the leader, another tab takes over; the new identity does not get the role back.

## Returns

`void`.

## Example

```ts
import { appWindow, disposeWindow } from "march/managers";

const tabs = appWindow();
tabs.on("cart", (data) => console.log("another tab changed the cart", data));

export function shutDown(): void {
  disposeWindow(); // the other tabs see count() drop and may pick a new leader
}
```

## Common mistakes

- Expecting the same tab id after a dispose: a new instance gets a new random id.
- Calling it on `beforeunload` to say goodbye: the manager already sends `bye` on `pagehide`.
