`MediaGrid` lays out the photos and videos of a post in one frame, the way social feeds do: a single photo keeps its
own shape, two sit side by side, three are one large and two stacked, four make a 2×2 grid, and when there are more the
last tile shows "+N". Every tile is a button that opens the item (you open your lightbox), a shimmering skeleton fills
the tile until the image has loaded, and an optional double tap (to like) is told apart from a single tap.

## When to use

- The media of one post, message or review: **MediaGrid**.
- A gallery of many photos to browse (an album, a product's images): a scrolling grid or a carousel; MediaGrid shows at
  most four tiles.
- One image with no grid logic: **Picture**.
- The full-screen view after a tile is opened: your lightbox or a **Dialog**; MediaGrid only reports which index was
  opened.

## How it works

`MediaGrid` runs once and returns `<div class="m-mgrid" role="group">`. When `items` or `max` changes, the tiles are
drawn again.

- At most `max` tiles are drawn (`2` to `4`, default `4`; values outside are clamped). The layout class is
  `m-mgrid-n1` … `m-mgrid-n4` from the number of tiles shown.
- One item keeps its own aspect ratio from `width` / `height`, clamped between 4:5 (portrait) and 1.91:1 (wide); without
  a size it is square. `shape="square"` or `"portrait"` forces 1:1 or 4:5.
- If more items exist than tiles, the last tile gets a dark overlay with `"+N"` (N = hidden items).
- Each tile is a `<button>` with a **Skeleton** until its image (a **Picture**) or video fires `load` / `error`, then the
  media fades in. A video with a `poster` shows the poster; without one, a muted `<video preload="metadata">` shows its
  first frame. Video tiles carry a small video mark in the corner (**CornerMark**).
- Taps: without `onDoubleTap`, a click calls `onOpen(index, el)` at once. With `onDoubleTap`, a pointer click waits
  230 ms: a second click on the same tile within that time calls `onDoubleTap` instead, otherwise `onOpen` runs.
  Keyboard presses (Enter / Space) always open at once. A waiting tap is cancelled when the grid is removed.

## Props

- `items` (required) — `MediaItem[]`: `{ src, alt?, kind?: "image" | "video", poster?, width?, height? }`. Plain array
  or accessor.
- `max` — tiles before "+N", `2`–`4`. Default `4`.
- `shape` — `"auto"` (default: a single photo keeps its shape), `"square"`, `"portrait"` (4:5).
- `gap` — space between tiles: `"none"`, `"thin"` (2 px, default), `"gap"` (a theme spacing step, rounded tiles).
- `label` — accessible name of the group. Default "N photos" (counts all items).
- `tileLabel` — `(index, total, item) => string`, each tile's accessible name. Default: the item's `alt`, then "Photo 2
  of 5".
- `skeleton` — `true` (default), `false` (no placeholder), or `() => node` for your own placeholder.
- `videoMark` — `true` (default), `false`, or `(item) => node` (the icon in the corner mark).
- `more` — `true` (default "+N"), `false`, or `(rest) => content`.
- `class` — extra classes on the root.

## Events

- `onOpen(index, el)` — a tile was pressed; `el` is the tile button (animate your lightbox from it).
- `onDoubleTap(index, el)` — a tile was tapped twice with a pointer within 230 ms.

## Example

```tsx
import { MediaGrid, heartBurst } from "march/ui";
import type { MediaItem } from "march/ui";

function PostMedia(props: { media: MediaItem[]; open: (index: number) => void; like: () => void }) {
  return <MediaGrid items={props.media} max={4}
    onOpen={(i) => props.open(i)}
    onDoubleTap={(_i, el) => {
      props.like();
      heartBurst(el, { count: 14, radius: 48 });   // the same burst as LikeButton, on the photo
    }} />;
}
```

## Accessibility and keyboard

The root is a `group` named "5 photos" (all items, including those behind "+N"). Each tile is a native button, reached
with Tab and pressed with Enter or Space, named from `alt` plus "Photo 2 of 5". The inner image has `alt=""` because the
button carries the name; the video mark and "+N" are `aria-hidden`. Give every meaningful image an `alt`.

## Common mistakes

- Leaving out `alt`: tiles are then named only "Photo 1 of 3", which says nothing about the content.
- Expecting `max={1}` or `max={6}`: the value is clamped to 2–4.
- Forgetting `width` / `height` for a single photo: the frame is square until you give the natural size, so tall and wide
  photos are cropped.
- Reacting to likes in `onOpen` as well: with `onDoubleTap` set, a double tap does not call `onOpen`, so there is no
  need to filter it out.
