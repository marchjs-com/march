# GestureHint

An animated finger that shows a gesture on a target element: tap, double tap, long press, swipe (left, right, up,
down, or start / end along the writing direction), drag along a path, pinch in / out (two touch points) and scroll.
A ripple marks each press, a trail follows each stroke and a caption sits beside the target. It closes on the user's
first real interaction with the target (press, key or wheel), on "Got it", on Escape, or after `repeat` loops.

```tsx
<GestureHint gesture="swipe-left" caption="Swipe to archive" remember="inbox-swipe">
  <MailRow mail={first} />
</GestureHint>
<GestureHint target="#map" gesture="pinch-out" repeat={Infinity} />
```

Without `target` the first element inside is the target. The finger is drawn in a layer (`Portal`, the "fx" layer by
default, above dialogs and toasts) exactly over the target; the caption is placed by the positioning engine (`place()`
of ui/popover: flips to stay on screen, inside an `OverlayScope` such as a `DevicePreview` it stays in the scope).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `target` | element / selector / accessor | first child element | where the gesture is shown |
| `gesture` | `GestureKind` / accessor | `"tap"` | `tap` `double-tap` `long-press` `swipe-left` `swipe-right` `swipe-up` `swipe-down` `swipe-start` `swipe-end` `drag` `pinch-in` `pinch-out` `scroll` (`GESTURE_KINDS` lists them) |
| `path` | `[u, v][]` (fractions of the target) | a gentle curve | the drag path |
| `open` / `bind:open` | `boolean` / accessor | `true` | with `setOpen` it is controlled |
| `onClose` | `(reason) => void` | | `interact` · `dismiss` (Got it) · `never` · `escape` · `done` |
| `onDone` | `() => void` | | the last loop played |
| `delay` | ms | `300` | before it appears |
| `caption` | text / node / `false` | the gesture's name, translated | |
| `placement` | `top` `bottom` `top-start` `bottom-end`… | `bottom` | the caption's side |
| `repeat` | `number` | `3` | loops before it closes; `Infinity` waits for the user |
| `hand` | `right` / `left` | `right` | a left hand is mirrored |
| `size` | px | `56` | the hand's width |
| `ripple`, `trail` | `boolean` | `true` | the press ripple, the stroke trail (drag: the dotted path) |
| `figure` | node / `() => node` | the hand | your own drawing (its fingertip is the top-left area) |
| `layer` | `fx` / `tooltip` | `fx` | |
| `dismissOnInteract` | `boolean` | `true` | close on the first press / key / wheel on the target |
| `closeButton` | `boolean` | `true` | the "Got it" button |
| `remember` | `string` | | a key: after the user acts on the target (or "Don't show again") it never shows again |
| `store` | `{ get(key), set(key, value) }` | localStorage (`m.gesture.<remember>`) | replace it (the user's profile, IndexedDB…) |
| `labels` | `{ gotIt, never, captions: { [gesture]: text } }` | translated | |
| `motion` | `boolean` / `{ duration }` | `true` | `false`: the still, illustrated pose; `duration`: ms per loop |
| `m:color` | colour token | the accent | the hand's ink, ripple, trail and caption ring |
| `class`, `children` | | | |

### From code (tours, first-run tips)

```ts
import { showGestureHint } from "march/touch";
const close = showGestureHint(row, { gesture: "swipe-left", caption: false, repeat: Infinity });
```

A tour step that carries `gesture: "swipe-left"` shows it on the step's target with this call and closes it with the
step (`onCleanup(showGestureHint(step.target, { gesture: step.gesture }))`).

## Accessibility

The drawing is `aria-hidden`; the caption is a polite live region and describes the target (`aria-describedby`), so
a screen reader hears "Swipe left" on the row. "Got it" and "Don't show again" are real buttons; Escape closes. With
reduced motion (or `motion={false}`) nothing moves: the finger stands at the gesture's key pose, with the trail as an
arrow (drag: the dotted path, pinch: two arrows, double tap: two rings).

## Composed of

Button ("Got it", "Don't show again"). The layer stack (`Portal`), the positioning engine (`place`), the motion engine
(`play`: transform and opacity; global speed, pause and reduced motion apply), `observeSize`.
