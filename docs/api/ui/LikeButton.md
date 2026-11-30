`LikeButton` is the heart under a post, a photo or a comment, with the number of likes next to it. Pressing it tells you
the new state; you store it and change the count, and the button plays the feedback people expect from social apps:
the heart squashes and springs back larger, fills with colour, a ring grows around it and a burst of small particles
flies out. Unliking is a short press without the burst. The count beside it rolls digit by digit (it is a CountRoll).

## When to use

- Liking / favouriting one item, with or without a count: **LikeButton**.
- Choosing among several emoji reactions: **ReactionPicker** (or LikeButton for the main reaction plus a picker for the
  rest).
- Bookmarking, starring, pinning: also LikeButton, with your own `icon` (a star, a bookmark) and `label`.
- An on/off button with no celebration (Mute, Wrap lines): a **Button** with `pressed`.
- The same heart pop on something that is not a button (a double tap on a photo): the `heartPop(el, on)` and
  `heartBurst(el, options)` helpers, exported next to LikeButton.

## How it works

`LikeButton` runs once and returns a ghost, pill-shaped **Button** (`class="m-like"`). It is controlled: it shows
whatever `liked` says and a press only calls `onToggle(next)` with the opposite value.

- On a press it first calls `onToggle(next)`, then plays the motion: the icon pops (unless `pop={false}`), and when
  `next` is `true` the burst starts from the heart (unless `burst={false}`). Burst size follows `size`: 20 / 26 / 34 px
  radius for sm / md / lg; `burstOptions` overrides count, radius and ring.
- The liked look: `aria-pressed="true"`, class `is-liked`, the heart filled with the local accent colour, which is brand
  pink unless `m:color` gives another colour.
- The count: when the `count` prop is present, a CountRoll is drawn as the label. It hides at 0 and rolls up or down
  when the count changes. Leave `count` out entirely for a heart without a number.
- Everything runs on the motion engine; with reduced motion the burst is skipped and only the fill changes.

## Props

- `liked` (required) — whether the current user likes it. Plain value or accessor / signal.
- `onToggle` (required) — `(next: boolean) => void`. Update `liked` and the count here.
- `count` — the number beside the heart (accessor or value). `null` counts as 0; 0 is hidden.
- `countFormat` — `"compact"` (default, `1.2K`), `"full"` (`1,234`) or Intl options `{ format, decimals }`, passed to
  CountRoll.
- `size` — `"sm"`, `"md"` (default), `"lg"`.
- `icon` — your own icon instead of the heart: an icon from `march/icons`, a node, or `(liked) => node` to draw a
  different icon per state. A March icon gets the same fill-on-like styling as the heart.
- `label` — the accessible name. Default "Like" (translated).
- `pop` — `false` turns off the icon pop on each toggle.
- `burst` — `false` turns off the particles on like.
- `colors` — `"brand"` (default: particles in the four brand colours) or `"single"` (the heart's colour).
- `burstOptions` — `{ count?, radius?, ring? }`: particle count (default 10), fly distance, `ring: false` drops the ring.
- `class` — extra classes on the button.

## Example

```tsx
import { LikeButton } from "march/ui";

function PostFooter(props: { post: { id: string; liked: boolean; likes: number };
  like: (id: string, on: boolean) => Promise<void> }) {
  let $liked = props.post.liked;
  let $likes = props.post.likes;
  const toggle = async (on: boolean) => {
    // optimistic: the heart and the count change at once
    $liked = on;
    $likes += on ? 1 : -1;
    try { await props.like(props.post.id, on); }
    catch { $liked = !on; $likes += on ? -1 : 1; }   // undo on failure
  };
  return <footer class="post-footer">
    <LikeButton liked={$liked} count={$likes} onToggle={toggle}
      label={`Like, ${$likes} likes`} />
  </footer>;
}
```

## Accessibility and keyboard

It is a native button with `aria-pressed`, so Tab reaches it, Enter and Space toggle it, and a screen reader says "Like,
toggle button, pressed". The accessible name is `label` (default "Like"), which replaces the button's content: the
count is **not** read as part of the name. Put the count into `label` (as in the example) when people should hear it.
The burst layer is `aria-hidden`.

## Common mistakes

- Not updating `liked` in `onToggle`: the button plays the burst but stays unliked. It is controlled.
- Passing `count={0}` for a post that should show no number at all: a 0 is hidden anyway, but the label slot is still
  reserved; leave `count` out for a heart without a count.
- Writing `color="brand-gold"` to recolour it: there is no `color` prop; use the common prop `m:color="brand-gold"`.
- Calling the server before updating the signal: the heart then reacts only after the round trip. Update first, roll
  back on error.
