`disposeIdle()` shuts the idle manager down. The idle manager watches pointer, keyboard, wheel, touch and scroll and
turns `idle().idle()` true after `timeout` ms without any. `disposeIdle()` removes its listeners and timer and
forgets every callback. It returns nothing.

## When to use

- Test clean-up (with fake timers, a leftover timer from one test could otherwise fire in the next).
- Dropping the "session about to expire" logic when the user signs out.
- Changing `timeout`, `events`, `throttle` or `hiddenIsIdle`: **configureIdle** disposes for you.

## How it works

It clears the pending timer, removes the activity listeners (`pointerdown`, `pointermove`, `keydown`, `wheel`,
`touchstart`, `scroll`, `focusin` by default) and the `visibilitychange` listener from the document, and empties the sets of
`onIdle`, `onActive` and `onActivity` callbacks. The state is not carried over: the next `idle()` starts a new instance
that is "active" with a fresh countdown. Because the callbacks were dropped, anything that registered them (Session and
Presence build on Idle) must register again. Presence reads the manager through its accessor, so it follows the new one.

## Example

```ts
import { idle, configureIdle, disposeIdle } from "march/managers";

configureIdle({ timeout: 5 * 60_000 });
idle().onIdle(() => lockScreen());
console.log(idle().idle());           // false

disposeIdle();                        // the countdown stops, lockScreen will not be called

idle().onIdle(() => lockScreen());    // register again on the new instance
```

## Common mistakes

- Expecting callbacks to survive a re-configure: register them after configuring.
- Disposing while the user is "idle": the new instance starts as active, it does not inherit idleness.
