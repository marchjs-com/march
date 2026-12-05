# EmojiBurst

A handful of emoji or stickers that burst out of something: a like, a sent message, a finished lesson, a birthday
wish. It wraps its child and bursts when the child is pressed, or each time `burst` changes; `emojiBurst(element)` does
it from code. Every piece flies its own arc (spread, distance, a pinch of gravity, a spin), grows, then shrinks and
fades. The pieces live in the fx layer above everything, never inside your layout, and clean themselves up; the
child's own click is never delayed.

```tsx
import { EmojiBurst, emojiBurst } from "march/animation";

<EmojiBurst emoji={["❤️", "💖", "💕"]}><LikeButton /></EmojiBurst>
<EmojiBurst trigger="manual" burst={$level} emoji={["⭐", "🏆"]} spread={360} count={24} distance={150}>
  <Avatar name="Ada" />
</EmojiBurst>

emojiBurst(sendButton, { emoji: ["🚀"], count: 8, spread: 60 });
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `emoji` | `string[]` | 🎉 ✨ 💖 ⭐ | taken in turn |
| `stickers` | `string[]` | | image addresses thrown with (or instead of) the emoji |
| `count` | `number` | `14` | pieces (1–60) |
| `spread` | degrees | `120` | the fan, centred upwards; `360` all round |
| `distance` | px | `110` | |
| `gravity` | px | `60` | how much they fall at the end |
| `duration` | ms | `1100` | |
| `size` | px | `26` | |
| `trigger` | `"press"` · `"manual"` | `"press"` | |
| `burst` | any | | bursts each time it changes |
| `haptic` | `boolean` | `true` | a light buzz with each burst |
| `motion` | `boolean \| "none"` | `true` | `false`: no burst |
| `children` | node | | what it bursts out of |

`emojiBurst(element | { x, y }, options)` takes the same options and resolves when the last piece is gone.

## Accessibility

The burst is decoration (`aria-hidden`, in the fx layer, never taking the pointer). The action it celebrates should say
itself in words (the like count, "Sent"); the burst adds joy, not meaning. Under reduced motion there is no burst.

## Composed of

No other component: the fx layer (`openLayer`), the motion engine (`play`) and the haptic behavior.
