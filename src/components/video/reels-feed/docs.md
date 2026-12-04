# ReelsFeed

A vertical feed of short videos, one per screen. It scrolls on CSS scroll-snap (a swipe or a wheel moves one reel);
only the reel in view plays, the others pause and go back to the start, and the next one preloads its metadata. A tap
pauses or plays with a big glyph flash; a double tap likes with a heart burst where the finger is. Sound is one choice
for the whole feed: one tap on "Tap for sound" (or the mute button) unmutes every reel, and the choice is remembered.
Each reel has the side actions (LikeButton with its count, comment, share, more, mute), the author row (Avatar, name,
VerifiedMark, an optional FollowButton), a ClampText caption, the music line and a thin progress line at the bottom.
Under reduced motion nothing autoplays: the poster shows with a play button.

```tsx
<ReelsFeed items={reels} bind:index={$i} onLike={(r, on) => like(r.id, on)} onComment={(r) => openComments(r.id)}
  onShare={(r) => share(r)} onFollow={(r, state) => follow(r.author, state)} height="100dvh" />
```

The video work sits in one small function (`mountReel`) so it can move to march/av's player later.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `items` | `{ id, src, poster, author: { name, avatar, verified }, caption, music, likes, comments, liked }[]` | — | the reels |
| `index` | number (`bind:index`) | 0 | the reel in view |
| `onIndexChange` | `(index, reel) => void` | — | another reel came into view |
| `loop` | boolean | `true` | `false`: the next reel at the end |
| `muted` | boolean (`bind:muted`) | `true` / remembered | sound off for the whole feed |
| `remember` | key or `false` | `"m.reels.muted"` | localStorage key of the sound choice |
| `actions` | boolean | `true` | the whole side column |
| `like`, `comment`, `share`, `more`, `muteButton` | boolean | `true` | each side action |
| `unmuteHint` | boolean | `true` | the "Tap for sound" pill while muted |
| `author`, `caption`, `music`, `progress` | boolean | `true` | the author row, caption, music line, progress line |
| `captionLines` | number | 2 | lines before "more" |
| `doubleTapLike` | boolean | `true` | `false`: a tap pauses at once |
| `onLike` | `(reel, liked) => void` | — | the heart or a double tap |
| `onComment`, `onShare`, `onMore` | `(reel) => void` | — | the side buttons |
| `onFollow` | `(reel, state) => void` | — | shows a FollowButton in the author row |
| `height` | CSS length | `"100%"` | the container decides by default |
| `motion` | `"pop"` or `false` | `"pop"` | the glyph flash, heart burst and smooth scroll |
| `labels` | object | `t` texts | `feed`, `like`, `comment`, `share`, `more`, `mute`, `unmute`, `play`, `tapForSound`, `reel(reel, index, count)` |
| `class` | class | — | parts: `m-reels-scroll`, `m-reel`, `-stage`, `-video`, `-flash`, `-play`, `-heart`, `-side`, `-action`, `-like`, `-comment`, `-share`, `-more`, `-mute`, `-info`, `-author`, `-name`, `-follow`, `-caption`, `-music`, `-progress`, `-hint` |

## Keyboard

↓ / Page Down / J: next reel · ↑ / Page Up / K: previous · Space: pause / play · M: sound on / off.

## Accessibility

The scroller is a `feed`; each reel an `article` with `aria-posinset` / `aria-setsize` and a name ("Video 2 of 10, by
Deniz"), focusable (the reel in view is the tab stop). The videos are decorative to screen readers (the name and the
caption carry the content); every button has a name, the like and mute buttons `aria-pressed`. RTL: the side column
and the text sit on the mirrored sides.
