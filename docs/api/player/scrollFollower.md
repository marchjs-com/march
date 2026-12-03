`scrollFollower(viewport, options?)` makes a scroll area follow the active element of something that plays: the current lyric line, the spoken paragraph, the last log line. The active element glides to a line near the top third of the view on a spring; as soon as the reader scrolls by hand, following pauses so the view never fights them, and `FollowChip` offers a way back.

## When to use

- Your own synced view (lyrics, transcript, live log) that needs the behaviour of `LyricsView` and `TranscriptView`.
- Anything where the "now" element moves and the reader may look elsewhere.
- Not for a fixed "scroll into view": use plain `scrollIntoView` for that.

## Parameters

- `viewport`: the scrolling element.
- `options.align`: where the active element's centre goes, as a fraction of the view height, default `0.4`.
- `options.current`: a function returning the element that is "now"; used by `back()` and to tell the direction.
- `options.quiet`: a function; when it returns true (reduced motion) the view jumps instead of gliding.
- `options.resume`: milliseconds after the reader stops before it follows again by itself; default never (the chip brings it back).
- `options.spring`: `{ stiffness, damping }` of the glide, default 80 and 18.

## Returns

A `ScrollFollower`: `following()` (true while it follows), `away()` (`"up"` or `"down"`: where "now" is from the reader's view), `follow(el, jump?)` (glide, or jump, to an element; ignored while paused), `back()` (follow again and glide to `current()`), `pause()` and `mark()` (tell it that a scroll position you set yourself is not the reader's). It listens to wheel, touch, scroll and navigation keys; scrolls it causes itself are not mistaken for the reader's.

## Example

```tsx
import { FollowChip, scrollFollower } from "march/player";

const viewport = document.querySelector<HTMLElement>(".lyrics")!;
const f = scrollFollower(viewport, { current: () => viewport.querySelector<HTMLElement>(".is-active") });

// every time the active line changes
export const onActive = (el: HTMLElement) => f.follow(el);

export const Chip = () => <FollowChip show={() => !f.following()} direction={f.away} onClick={f.back} />;
```

## Common mistakes

- Setting `scrollTop` yourself while following without calling `mark()`: the follower thinks the reader scrolled and pauses.
- Forgetting `current`: `back()` and `away()` then have nothing to point at.
