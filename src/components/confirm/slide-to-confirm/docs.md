# SlideToConfirm

Drag a thumb along a track to confirm something that should never happen by accident: pay, end a call for everyone,
wipe a device, unlock. The label fades as the thumb moves and a trail in the tone follows it; let go before the
threshold and it springs back. At the end: a haptic, a check and `onConfirm`; a returned promise shows busy, then done
or the error (and the thumb comes back for another try).

```tsx
import { SlideToConfirm } from "march/confirm";

<SlideToConfirm tone="danger" labels={{ label: "Slide to wipe the phone" }} onConfirm={() => api.wipe(device.id)} />
<SlideToConfirm labels={{ label: "Slide to pay ₺240" }} resetAfter={3000} onConfirm={pay} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `onConfirm` | `() => unknown \| Promise` | | runs at the end; a promise shows busy, then done or its error |
| `onCancel` | `(progress) => void` | | let go before the threshold (0–1 reached) |
| `threshold` | `number` 0–1 | `0.9` | how far the thumb must go when let go |
| `tone` | colour token | `primary` | thumb, trail and done colour |
| `size` | `sm` · `md` · `lg` | `md` | |
| `icon` | icon | arrow | the thumb's icon (mirrored in RTL) |
| `doneIcon` | `true` · `false` · icon / node | check | the mark when done |
| `disabled` | `boolean` | | |
| `resetAfter` | `number` (ms) | — (stays done) | slide back to the start after success |
| `reset` | accessor | | a change of its value slides the thumb back |
| `haptic` | `boolean` · kind | `success` | the vibration at the end (`error` after a failure) |
| `labels` | `{ label, busy, done, error, button, value }` | translated | every text; `error(e)`, `value(percent, ready)` |
| `motion` | `spring` · `none` · `false` · `(thumb, phase) => playback` | `spring` | the spring back and the short glide to the end |
| `class` | | | |

## Accessibility

The thumb is a `slider` (0–100) named by the label: arrows move it a tenth (Shift: all the way; Up / Down as Right /
Left, mirrored in RTL), Home / End jump, and Enter confirms once it is past the threshold; the value text says "Not
confirmed" or "Ready: press Enter". Leaving the thumb (blur) slides it back. A button named "Confirm" confirms in one
step for screen-reader users; it is out of sight until it has keyboard focus. A polite live region says "Working…",
"Done" or the error. The drag is the drag behavior: a threshold, pointer capture, Escape cancels, `di` along the
writing direction. With reduced motion or `motion={false}` the thumb jumps instead of springing.

## Composed of

Button (the screen-reader button), CheckMark (the done mark), Spinner (busy on the thumb).
