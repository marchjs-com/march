`FEED_ENTER` is the table of ready-made entrance animations of `LiveFeed`: the motion a new item makes when it joins
the feed. Each key is a preset name (`flip`, `slide`, `fade`, `pop`, `drop`, `zoom`, `blur`, `swing`, `unfold`, `glide`,
`spin`); each value is a function that returns the keyframes, duration and easing of that motion. You normally never
touch the table: you write `enter="pop"` on a `LiveFeed`. It is exported for people who want to read a preset, reuse it
on another element, or start from one to build their own.

## When to use

- Choosing how a feed's new items arrive: pass the name, `<LiveFeed enter="drop" />`.
- Writing your own motion: pass a `FeedMotion` object to `enter` (`{ keyframes, duration?, easing? }`); no table needed.
- Reusing a preset on something that is not a feed: call the preset and give the result to the motion engine's `animate`.

## How it works

Every preset is `(ctx) => FeedMotion`. The context `{ wall, rtl }` says whether the feed is the card wall variant
(`flip` starts a bit smaller there) and whether the text direction is right-to-left (`glide` comes from the reading start
side, so it mirrors). The result is `{ keyframes, duration, easing }`, where `keyframes` uses only `opacity`, `transform`
and `filter`, the properties a browser animates without re-layout. Durations run from about 520 ms (`slide`) to 1000 ms
(`swing`).

The presets: `flip` (swings down in 3D out of a blur, the default), `slide` (drops in from above), `fade`, `pop` (grows
past its size and settles), `drop` (falls and bounces), `zoom` (comes from in front of the screen), `blur` (sharpens out
of a glow), `swing` (hangs from the top edge), `unfold` (opens like a blind), `glide` (slides in sideways with a skew),
`spin` (turns once on its axis).

## Example

```tsx
import { LiveFeed, FEED_ENTER } from "march/landing";

// 1. the normal way: a name
const feed = <LiveFeed enter="pop" next={() => nextEvent()} />;

// 2. read a preset and reuse it on any element
const motion = FEED_ENTER.zoom({ wall: false, rtl: false });
function highlight(el: HTMLElement) {
  // the keyframes are a plain { property: [from, to] } object, which the Web Animations API accepts as it is
  el.animate(motion.keyframes as PropertyIndexedKeyframes, { duration: motion.duration, easing: "ease-out" });
}

// 3. your own motion: no table involved
const own = <LiveFeed enter={{ keyframes: { opacity: [0, 1], transform: ["scale(.9)", "scale(1)"] }, duration: 400 }} />;
```

## Common mistakes

- Calling a preset without the context object: every preset takes `{ wall, rtl }`.
- Expecting changes to the table to be picked up: LiveFeed reads the table when an item arrives, so a changed entry would
  apply to later items, but treat the table as read-only and pass your own `FeedMotion` instead.
- Animating width, height or top: layout properties make a feed jump; stay with `opacity`, `transform` and `filter`.
