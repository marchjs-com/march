`FollowChip` is the "back to now" chip of a view that follows a playing time (lyrics, a transcript, a live log). It shows while the reader has scrolled away from the active line, its arrow points to where "now" is, and a press brings the view back.

## When to use

- A synced view of your own that uses `scrollFollower()`; `LyricsView` and `TranscriptView` already include their chips.
- Any scrolling feed with a "jump to latest" action.
- Not a general floating action button: it exists only for the follow pattern.

## How it works

The chip is a button that is drawn when `show` is true. `direction` (`"up"` or `"down"`) turns its arrow towards the active line. Pair it with a follower: `scrollFollower(viewport)` gives `following()`, `away()` and `back()`, which map to `show={() => !f.following()}`, `direction={f.away}` and `onClick={f.back}`. When it appears, it slides in with the motion engine (not under reduced motion). `placement` puts it at the top or the bottom of the view.

## Props

- `show`: Shown while true (the reader scrolled away).
- `direction`: Where "now" is from what the reader sees: "down" (default) or "up"; picks the arrow.
- `onClick`: Called on a press: bring the view back.
- `label`: The text (default "Back to now").
- `icon`: Your own icon, or false for none (default an arrow toward now).
- `tone`: Chip tone (default "primary").
- `placement`: "bottom" (default: floats at the bottom center of its positioned parent), "top", or "inline".
- `motion`: false (or reduced motion): appears at once.
- `class`: Extra classes on the root.

## Example

```tsx
import { FollowChip, scrollFollower } from "march/player";

export const Feed = () => {
  let viewport!: HTMLElement;
  const f = () => scrollFollower(viewport, { current: () => viewport.querySelector<HTMLElement>(".is-now") });
  return (
    <div style={{ position: "relative" }}>
      <div bind:this={viewport} style={{ overflow: "auto", height: 320 }}>{/* rows */}</div>
      <FollowChip show={() => !f().following()} direction={f().away} onClick={f().back} />
    </div>
  );
};
```

## Common mistakes

- Putting the chip inside the scrolling element: it scrolls away; place it in a wrapper that is positioned over the view.
- Forgetting `direction`: the arrow then cannot tell where "now" is.
