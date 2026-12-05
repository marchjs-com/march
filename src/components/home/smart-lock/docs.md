# SmartLock

A door lock you can trust with one hand. Locked, it shows a big closed padlock; opening it takes a hold (HoldButton's
ring fills while pressed), so an accidental tap never opens the door. Unlocked, the shackle springs open, a Lock button
closes it at once, and with `autoLock` a line counts down until it locks itself again. Locking and unlocking are promise
hooks: while one runs the lock says "Unlocking…"; if it fails the padlock shakes and says "Jammed" with the reason.
The battery and the last event ("Ayşe unlocked it · 2 minutes ago") sit around it.

```tsx
import { SmartLock } from "march/home";

<SmartLock bind:locked={$locked} name="Front door" battery={64} autoLock={30}
  onUnlock={() => api.unlock("front")} onLock={() => api.lock("front")} lastEvent={{ who: "Ayşe", action: "unlocked", at: lastAt }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `locked` | `boolean` | `true` | `bind:locked` (written after the hook succeeds) |
| `name` | `string` | "Door" | |
| `battery` | `0–100` | | warns under 40, red under 20 |
| `autoLock` | seconds | | an unlocked door locks itself |
| `lastEvent` | `{ who, action, at }` | | |
| `hold` | ms | `900` | how long to hold to unlock |
| `onLock` / `onUnlock` | `() => unknown \| Promise` | | a rejection shows "Jammed" |
| `disabled` | `boolean` | | |
| `labels` | `{ locked, unlocked, locking, unlocking, jammed, hold, holdHint, lock, battery(p), autoLock(s), event(e, when) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | the shackle springs, a failure shakes |
| `class` | | | |

## Accessibility

The lock is a region named by the door. Its state is a status line in words (Locked, Unlocking…, Jammed). Unlocking
is HoldButton: Space or Enter held down works like a press, and its hint says how. The error is an alert. The auto-lock
countdown is plain text, read when focused, not announced every second.

## Composed of

HoldButton (unlock), Button (lock), Badge (battery); secondBeat (ui/clock) for the countdown.
