`swipe` detects a quick flick across an element with a finger, a pen or a mouse, and tells you in which direction it
went: `"left"`, `"right"`, `"up"` or `"down"`. It does not move anything itself; it only reports the gesture, so you
decide what a swipe means (next photo, close the sheet, delete the row). It is written as a `use:` action: you put it on
an element and the cleanup is handled for you.

## When to use

- A short flick that triggers an action once: carousels, dismissing a toast or bottom sheet, "swipe to archive".
- Content that must follow the finger while it moves (a draggable card, a slider): use `drag`, which tracks the position
  and can spring back. `swipe` only reports after the finger lifts.
- A mouse-only or keyboard-only interaction: do not rely on a swipe alone; always offer a button as well.

## How it works

The action listens for `pointerdown`, `pointerup` and `pointercancel` on the element. On press it captures the pointer, so
the release is delivered to the element even when the finger or mouse ends outside it; if the browser cancels the
pointer (it took the gesture for scrolling), the gesture is dropped and nothing is reported. On release it measures how far (`dx`, `dy`) and how
fast the pointer travelled since it went down. A swipe is accepted when the longer axis travelled at least `threshold`
pixels (default 40) **or** the pointer moved faster than 0.5 pixels per millisecond (a quick short flick). Everything
slower and shorter is a tap or a small wobble and is ignored.

Accepted gestures are reported along the axis that moved more: horizontal wins when `|dx| > |dy|` (`"right"` for
positive `dx`, `"left"` otherwise); vertical otherwise (`"down"` for positive `dy`, `"up"` otherwise). Diagonals therefore
resolve to the dominant direction. The options are read once when the action starts; they are not reactive.

Unless the element already has its own inline `touch-action`, the action sets `touch-action: pan-y`: sideways swipes are
yours and the page still scrolls vertically.

The action returns its cleanup function, which removes the listeners. In JSX you just write `use:swipe={...}`.

## Options

The value you give to `use:swipe` is an object:

- `onSwipe` - `(dir: "left" | "right" | "up" | "down") => void`, called once per accepted swipe.
- `threshold` - the distance in pixels that counts as a swipe. Default 40.

Without `onSwipe` (or when the value is not an object) nothing happens.

## Example

```tsx
import { swipe } from "march/motion";

function Gallery(props: { photos: string[] }) {
  let $index = 0;
  const go = (d: number) => { $index = Math.min(props.photos.length - 1, Math.max(0, $index + d)); };
  return <div
    class="gallery"
    // Allow vertical page scrolling but let us handle horizontal gestures.
    style="touch-action: pan-y"
    use:swipe={{ threshold: 60, onSwipe: (dir: string) => { if (dir === "left") go(1); else if (dir === "right") go(-1); } }}
  >
    <img src={props.photos[$index]} alt={`Photo ${$index + 1}`} />
    <button on:click={() => go(-1)}>Previous</button>
    <button on:click={() => go(1)}>Next</button>
  </div>;
}
```

## Common mistakes

- Watching for vertical swipes without changing `touch-action`: the default is `pan-y`, which leaves vertical gestures
  to the browser's scrolling. Set `touch-action: pan-x` on the element yourself for vertical swipes; your own inline
  value is kept.
- Using it as the only way to reach an action: provide a button or key as well, so people without a touchscreen and
  assistive technology users can do the same thing.
- Expecting live feedback while swiping; this action reports once, after release.
