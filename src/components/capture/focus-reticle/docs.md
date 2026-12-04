# FocusReticle

The tap-to-focus square of a camera. It lands where `at` points (0–1 of the frame), shrinks in and settles, and fades
after `hideAfter` ms unless it is `locked` (then an "AE/AF LOCK" tag shows). Beside it an optional exposure slider
with a sun (drag it or use the arrow keys). `tapPoint(e, el, mirror)` turns a tap into the 0–1 point. The parent must
be positioned.

```tsx
let $focus = null, $ev = 0
<div class="viewfinder" on:pointerup={(e) => { $focus = tapPoint(e, e.currentTarget); void cam.focusAt($focus.x, $focus.y) }}>
  <video … />
  <FocusReticle at={$focus} exposure={$ev} onExposure={(v) => { $ev = v; void cam.exposure(v) }} />
</div>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `at` | `{ x, y }` (0–1) / accessor / `null` | | a new object replays the landing |
| `locked` | `boolean` | `false` | stays, shows the lock tag |
| `hideAfter` | ms | `2200` | `0` = never fades |
| `exposure` | `−2…2` | | shows the slider |
| `onExposure` | `(v) => void` | | dragged / stepped (shows the slider too) |
| `lockLabel` | `string` / `false` | "AE/AF LOCK" | |
| `exposureLabel` | `string` | "Exposure" | slider name |
| `exposureIcon` | icon / `false` | sun | the thumb |
| `size` | px | `76` | side of the square |
| `color` | color token | `warning` | `m:color` works too |
| `motion` | `false` / `"none"` | | no landing, no fade |
| `class` | class value | | |

`tapPoint(e, el, mirror?)` → `{ x, y }`: with `mirror` (a selfie view shown mirrored) the x is flipped back into the
camera's frame: pass that one to `focusAt`, show the reticle at the unmirrored one.

## Accessibility

The square is decorative and lets taps through. The exposure slider is `role="slider"` (vertical, −2…2, value text
"+0.3 EV"): ↑ / → brighter, ↓ / ← darker (Shift ×10), Home / End the ends; dragging uses the drag behavior. Reduced
motion: no landing animation and no fade transition.

## Composed of

—
