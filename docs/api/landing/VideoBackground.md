`VideoBackground` puts a muted, looping video behind your content: the hero of a landing page, a call-to-action band, a
slide. The text and buttons you put inside sit on top of the video; a tint layer keeps them readable. It is careful with
people's data and attention: the poster image shows first and stays when the visitor has save-data on, a 2G connection
or reduced-motion, and a small pause button lets anyone stop the movement.

## When to use

- A short decorative loop behind a headline: **VideoBackground**.
- A background image, a gradient or a canvas effect: **Overlay** (VideoBackground is built on it).
- A video the visitor is meant to watch, with sound and controls: a normal video player, not a background.
- A hero with a title and buttons: **Hero**, with VideoBackground as its media.

## How it works

It renders a root `<div class="m-vbg">` with an `Overlay` of type video at the back, an optional tint overlay above it and
your `children` in `.m-vbg-content` on top. The Overlay does the loading work.

- **Poster first.** The `poster` image is drawn immediately. The video is only fetched and played when media is not "quiet":
  not when `prefers-reduced-motion` is on, `saveData` is set or the connection is 2G. In those cases the poster stays
  and no pause button is drawn.
- **Plays only while visible.** The video plays while it is in the viewport and stops when it leaves the page.
- **Tint.** `tint` is `"dark"` (default), `"light"`, `"brand"` or `"none"`; `tintOpacity` is its strength from 0 to 1
  (default 0.45). It is a vignette overlay, which keeps text readable at the edges.
- **Pause button.** Unless `controls` is `false`, a small round IconButton in the corner toggles play and pause (WCAG
  2.2.2: moving content must be stoppable). If the visitor pauses it, it stays paused even if the video scrolls out and in
  again.
- `src` can be an accessor, so the file can change; `position` is the video's `object-position` (`"center"`, `"50% 30%"`).

## Props

- `src` — URL of an mp4 or webm file (a string or accessor), required.
- `poster` — poster image URL.
- `tint`, `tintOpacity`, `position`.
- `controls` — `false` removes the pause button.
- `icons` — `{ play?, pause? }`: your own icons (icon or node).
- `labels` — `{ play?, pause? }`: accessible names, defaults "Play background video" and "Pause background video".
- `class`, `children`.

## Example

```tsx
import { VideoBackground, SectionHead } from "march/landing";

function Banner() {
  return <VideoBackground src="/media/city.webm" poster="/media/city.jpg" tint="dark" tintOpacity={0.5} position="50% 40%">
    <SectionHead
      as="h1"
      size="xl"
      title="Build the web you imagined"
      lead="From idea to launch in an afternoon."
      actions={[{ label: "Get started", href: "/signup" }]}
    />
  </VideoBackground>;
}
```

## Accessibility and keyboard

The video is decorative and hidden from assistive technology; the content you place on top is the real content. The pause
button is focusable, has an accessible name that changes with its state and works with Enter and Space. Keep
text contrast high: use `tint` rather than relying on the footage.

## Common mistakes

- Using it for a video with speech: it is muted and meant as decoration only.
- Forgetting a `poster`: before the video loads (or in quiet mode) there is nothing to see.
- Heavy files: keep loops short (a few seconds, a few MB) in webm or mp4; they also load on mobile data.
- Setting `controls={false}` on a long loop: visitors can no longer stop the motion.
