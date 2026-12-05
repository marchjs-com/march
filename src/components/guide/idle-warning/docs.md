# IdleWarning

The idle-timeout warning of a signed-in app. It watches activity through the IdleManager (`march/managers/idle`:
pointer, keys, wheel, touch and scroll, one listener for the whole app). After `timeout` ms without any, a Dialog
asks "Are you still there? You will be signed out in 0:59" while a ProgressRing counts the last `countdown` down.
"Stay signed in" starts the wait over (through `onStay`, which may refresh the session and return a promise), "Sign
out now" calls `onSignOut`, and when the count ends `onTimeout` runs. Activity before the dialog starts the wait over;
activity inside the dialog never closes it silently: only a choice does. The clock is injected (`now`), so tests and
demos run on fixed dates.

```tsx
import { IdleWarning } from "march/guide";

<IdleWarning timeout={15 * 60_000} countdown={60_000}
  onStay={() => api.refreshSession()}
  onSignOut={() => auth.signOut()}
  onTimeout={() => auth.signOut({ reason: "idle" })} />
```

With the session manager: extend it on Stay, and only watch while someone is signed in.

```tsx
import { session } from "march/managers/session";
<IdleWarning enabled={() => session().active()} onStay={() => session().extend()} onTimeout={() => session().end()} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `timeout` | `number` (ms) / accessor | 15 minutes | inactivity before the warning |
| `countdown` | `number` (ms) / accessor | `60000` | how long the warning counts down |
| `enabled` | `boolean` / accessor | `true` | watch at all; turning it on starts the wait over. The IdleManager's `pause()` holds it too |
| `now` | `() => number \| Date` | `Date.now` | the clock (a test clock; one that reads a signal moves at once) |
| `onStay` | `() => unknown` | | "Stay signed in"; a promise keeps the button busy, a rejection keeps the dialog open with a message |
| `onSignOut` | `() => unknown` | | "Sign out now" (busy while its promise runs); without it the button is left out |
| `onTimeout` | `() => void` | | once, when the countdown ends |
| `onWarn` | `() => void` | | when the warning opens |
| `onPhase` | `(phase) => void` | | `"active"`, `"warning"`, `"ended"`, `"off"` |
| `labels` | `{ title, message(time), stay, signOut, failed }` | translated | every text |
| `ring` | `boolean` | `true` | the countdown ring; false: only the text |
| `color` | color token | `warn` | the ring's colour |
| `motion` | `scale` · `fade` · `rise` · `none` · `false` | `scale` | the dialog's entrance; `false`: nothing moves (the ring jumps a second at a time) |
| `class` | | | extra classes on the dialog |
| `children` | node | | more content in the dialog ("Your draft is saved") |

## Accessibility

A modal Dialog named by its title; it cannot be dismissed by Escape or the scrim (there is no ×), so a stray key or
click never closes it silently: focus starts on "Stay signed in". The time left is said politely once when the dialog
opens and then every 15 seconds only, never every second; the visible ring is `aria-hidden` (the text says the time).
A failing `onStay` shows its message with `role="alert"`. With reduced motion or `motion={false}` the dialog appears
without movement and the ring does not sweep.

## Composed of

Dialog (the window), Button (the two choices), ProgressRing (the countdown), LiveStatus (the polite announcements).
