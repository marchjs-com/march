`idle()` returns the idle manager: it answers "has the person stopped doing anything?". Mouse or finger movement, key
presses, scrolling and focus changes count as activity; after a time with none of them (one minute by default) `idle()`
becomes `true`, and it goes back to `false` on the next activity. The session manager builds on it for automatic
sign-out warnings, and you can use it to pause videos, stop polling or show "are you still there?".

## When to use

- Pause expensive or noisy work while nobody is looking: polling, animations, live updates.
- Run something once the user comes back: refresh stale data on `onActive`.
- Sign-out after inactivity: use the session manager (`session()`), which already uses this one.
- Tab is hidden or in the background: `viewport().visible()` and `appWindow().visible()` say so; idle is about input.

## How it works

On first use it adds passive, capturing listeners on `document` for the configured `events` (default `pointerdown`,
`pointermove`, `keydown`, `wheel`, `touchstart`, `scroll`, `focusin`) and arms a timer. Each handled activity records the
time (at most once per `throttle`, default 250 ms) and re-arms the timer. When it fires, `idle()` turns `true` and the
`idle:idle` event and the `onIdle` callbacks run; the next activity turns it `false` and runs `onActive` with how long the
person was away. A hidden tab counts as activity coming back; `hiddenIsIdle: true` makes a hidden tab idle at once.

The state is reactive: read `idle()` and `lastActive()` in bindings or effects. `remaining()` is not reactive; it is the
time left before idle right now.

## Methods

- `idle()` — `true` after `timeout` ms without activity. `lastActive()` — time of the last activity.
- `onIdle(fn)`, `onActive(fn(idleForMs))`, `onActivity(fn)` — subscribe; each returns an unsubscribe function. Remove them
  yourself (they are not tied to a component).
- `reset()` — count as activity now. `pause()` / `resume()` — stop the timer for a video or a long upload; `idle()` stays
  `false` meanwhile. `paused()`, `remaining()`.

Options (`configureIdle`): `timeout` (60 000), `events`, `throttle` (250), `hiddenIsIdle` (false).

## Example

```tsx
import { idle, configureIdle } from "march/managers";
import { Dialog, Button } from "march/ui";

configureIdle({ timeout: 5 * 60_000 }); // five minutes

export function AwayGuard() {
  const away = () => idle().idle(); // reactive

  return (
    <Dialog open={away} title="Still there?">
      <Button on:click={() => idle().reset()}>Yes, I am here</Button>
    </Dialog>
  );
}

// outside components: stop the unsubscribe when you are done
const off = idle().onIdle(() => pauseVideo());
```

## Common mistakes

- Subscribing with `onIdle` in a component and never calling the returned function: the callback outlives the component.
- Expecting `idle()` to be true while a video plays: playing does not count as activity, so `pause()` it first.
- Treating idle as a security feature. It only observes this tab's input.
