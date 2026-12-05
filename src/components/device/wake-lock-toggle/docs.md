# WakeLockToggle

"Keep the screen on" for pages people read from a distance: a recipe while cooking, a map while walking, slides, a
timer. While it is on the page holds a screen wake lock (`navigator.wakeLock`). Browsers drop the lock while the tab
is hidden, so it asks again when the tab comes back; it lets go when it is turned off or the component leaves. Where
the browser has no wake lock (older Firefox and Safari) the switch is disabled with the reason under it; where it
refuses (battery saver) the switch turns back off and says so.

```tsx
import { WakeLockToggle, screenWakeLock } from "march/device";

<WakeLockToggle bind:value={$awake} />
<WakeLockToggle variant="button" labels={{ label: "Keep awake while cooking" }} />

// without the control
const lock = screenWakeLock(); await lock.request(); … await lock.release();
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `boolean` | `false` | wanted on; `bind:value` |
| `onChange` | `(on) => void` | | |
| `variant` | `"switch"` · `"button"` | `"switch"` | a labelled Toggle or an icon button that stays pressed |
| `hint` | `string \| false` | what it does / why it cannot | the line under it |
| `onError` | `(error) => void` | | the browser refused the lock |
| `labels` | `{ label, on, unsupported, failed }` | translated | every text |
| `class` | | | |

`wakeLockSupported()` and `screenWakeLock()` (`held()`, `request()`, `release()`) are the same logic without the control.

## Accessibility

The switch is a Toggle (`role="switch"`, its label next to it); the button is an IconButton with `aria-pressed` and the
label as its name. The hint is tied to the control with `aria-describedby`, so "This browser cannot keep the screen on"
is read with it. Nothing moves except the button's soft glow while the lock is held.

## Composed of

Toggle (the switch), IconButton (the button variant).
