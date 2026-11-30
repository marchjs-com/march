`FEED_LEAVE` is the table of ready-made exit animations of `LiveFeed`: the motion the oldest item makes when a newer one
pushes it out of the feed. Each key is a preset name (`blur`, `fade`, `shrink`, `fall`, `slide`, `dissolve`, `fold`); each
value is a function that returns the keyframes, duration and easing of that motion. In an app you choose one with
`leave="fall"` on a `LiveFeed`; the table is exported so you can read a preset, reuse it, or build your own from it.

## When to use

- Choosing how the oldest item leaves: pass the name, `<LiveFeed leave="shrink" />`.
- No exit animation, the item just disappears: `leave="none"`.
- Your own motion: pass a `FeedMotion` object (`{ keyframes, duration?, easing? }`) to `leave`.
- For how items arrive, see `FEED_ENTER`.

## How it works

Every preset is `(ctx) => FeedMotion`, where the context is `{ wall, rtl }` (card wall variant, right-to-left text).
Only `fall` and `slide` use `rtl`: `slide` exits toward the end side of the text and `fall` tips over toward it, so
both mirror. The result carries
`keyframes` (using `opacity`, `transform` and `filter` only), a duration (360 to 620 ms) and an easing. When the feed plays
a leave motion it first lifts the leaving item out of the flow at its current position, so the list keeps its size
while the item fades and the others do not jump; when the animation finishes the element is removed and its scope
disposed.

The presets: `blur` (shrinks into a blur, the default), `fade`, `shrink` (to 30 %), `fall` (tips over and falls away),
`slide` (slides out sideways), `dissolve` (grows and dissolves into light), `fold` (folds away around its top edge).

## Example

```tsx
import { LiveFeed, FEED_LEAVE } from "march/landing";

// 1. the normal way: a name
const feed = <LiveFeed leave="dissolve" max={6} next={() => nextEvent()} />;

// 2. read a preset (here for a right-to-left page)
const fall = FEED_LEAVE.fall({ wall: false, rtl: true });
console.log(fall.duration, Object.keys(fall.keyframes)); // 560, ["opacity", "transform"]

// 3. your own: it only needs keyframes
const own = <LiveFeed leave={{ keyframes: { opacity: [1, 0] }, duration: 200 }} />;
```

## Common mistakes

- Expecting a long leave motion to delay the next item: new items arrive on their own schedule; a slow exit just overlaps
  with them. Keep leaves short.
- Passing a name that is not in the table: LiveFeed falls back to `blur`.
- Animating layout properties: they would resize the lifted element; use `opacity`, `transform` and `filter`.
