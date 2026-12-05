# HoldButton

Press and hold to confirm something that cannot be undone: delete an account, publish, send to everyone. While it is
held a fill sweeps across the button (or, with `variant="ring"`, a ring fills around a round icon button) and the label
says "Keep holding…". Letting go early springs the fill back and says how it works. At the end comes a haptic and a
check, then `onConfirm`; a returned promise shows busy, then done, or the error with a way to try again.

```tsx
import { HoldButton } from "march/confirm";

<HoldButton tone="danger" icon="lucide:trash-2" duration={1500} onConfirm={() => api.deleteProject(id)}>
  Hold to delete
</HoldButton>
<HoldButton variant="ring" icon="lucide:send" labels={{ label: "Hold to send" }} onConfirm={send} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `onConfirm` | `() => unknown \| Promise` | | runs when the hold completes; a promise shows busy, then done or its error |
| `onCancel` | `(progress) => void` | | let go too early (0–1 reached) |
| `duration` | `number` (ms) | `1200` | how long to hold |
| `tone` | colour token | `primary` | fill, ring and done colour (`danger` for a delete) |
| `variant` | `fill` · `ring` | `fill` | a button the fill sweeps across, or a round icon button with a ring |
| `size` | `sm` · `md` · `lg` | `md` | |
| `icon` | icon | — (ring: ✓) | before the label; the ring look's only content |
| `doneIcon` | `true` · `false` · icon / node | check | the mark shown when done |
| `disabled` | `boolean` | | |
| `resetAfter` | `number` · `false` | `2000` | ms before it is ready again; `false` keeps "Done" |
| `reset` | accessor | | a change of its value puts the button back |
| `haptic` | `boolean` · kind | `success` | the vibration at the end (`error` after a failure) |
| `labels` | `{ label, holding, hint, busy, done, error }` | translated | every text; `error` may be `(error) => text` |
| `motion` | `spring` · `none` · `false` · `(el, phase) => playback` | `spring` | the spring back and the check's pop (the progress always shows) |
| `class`, `children` | | | children: the label of the fill look |

## Accessibility

It is a real button (Button, or IconButton in the ring look). Its name is the label, and while held it becomes
"Keep holding…", then "Working…", "Done" or the error. `aria-describedby` says "Press and hold to confirm". From the
keyboard, hold Space or Enter; letting the key go early cancels, as does leaving the button (blur). A polite live
region says each change once, with the error's message after a failure. Busy sets `aria-busy` and disables the button.
The progress plays on the motion engine as essential: with reduced motion the fill still shows how far the hold has
got (it is information); only the spring back and the check's pop stop moving. A long touch does not open the context
menu.

## Composed of

Button (the fill look), IconButton (the ring look), CheckMark (the done mark), Spinner (busy in the ring look).
