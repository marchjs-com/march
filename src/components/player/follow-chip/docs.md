# FollowChip

The "back to now" chip of a view that follows a playing time (lyrics, a transcript, a live log): it shows while the reader has scrolled away, its arrow points to where "now" is, and a press brings the view back. `scrollFollower(viewport)` is the follow logic that goes with it.

```tsx
const f = scrollFollower(viewport, { current: () => activeRow })
effect(() => f.follow(rowOf($active)))
<div class="scroller" bind:this={viewport}>…</div>
<FollowChip show={() => !f.following()} direction={f.away} onClick={f.back} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `show` | `boolean` / accessor | | shown while true |
| `direction` | `"up"` `"down"` / accessor | `"down"` | picks the arrow |
| `onClick` | `() => void` | | bring the view back |
| `label` | text / accessor | "Back to now" (translated) | |
| `icon` | icon / `false` | an arrow toward now | |
| `tone` | Chip tone | `primary` | |
| `placement` | `bottom` `top` `inline` | `bottom` | floats in its positioned parent, or flows |
| `motion` | `boolean` | `true` | false or reduced motion: appears at once |
| `class` | class value | | |

`scrollFollower(viewport, { align, current, quiet, resume, spring })` returns `{ following(), away(), follow(el, jump?), back(), pause(), mark() }`: `follow` glides the scroll on the motion engine so `el`'s center sits at `align` (0.4 of the height); the reader's wheel, touch, keys or scrollbar pause it until `back()` (or `resume` ms later); `mark()` tells it a scroll you set yourself is not the reader's.

## Accessibility

The chip is a button with its text; the arrow is decorative. Following never moves keyboard focus; the reader's own keys (Page Up / Down, arrows on the scroller) pause it.

## Composed of

Chip.
