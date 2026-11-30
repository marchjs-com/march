`Media` shows one media file, whatever it is: an image, a video or an audio clip. You give it a URL and, if you
know it, the kind; with `kind="auto"` it guesses from the file extension. It picks the right element (`<img>`,
`<video>` or `<audio>`), turns on the native player controls for video and audio, keeps the file inside its
container, and replaces it with a short message when the file cannot be loaded or there is no URL at all. It is the
building block of attachment previews, chat files, CMS fields and the `openMedia` dialog.

## When to use

- Showing a file whose kind you do not control (an upload, an attachment, a link from data): **Media**.
- Only images, with `srcset`, intrinsic size and "data or node" slots: **Picture**.
- A full-screen preview on click: `openMedia(url)`; a grid of thumbnails that opens it: **MediaGrid**.
- A muted looping background video behind content: **Overlay**.
- An audio player that shows the sound's shape: **Waveform** next to your own `<audio>`.

## How it works

`Media` returns a reactive region, not a fixed element. Whenever a value it reads changes (`src`, `kind`, `alt`,
`poster`, `size`, `class`), the region builds a fresh element for the new values: switching `src` from a video to an
image really swaps `<video>` for `<img>`. Values that are not accessors (`controls`, `autoplay`, `loop`, `muted`) are
read when the element is built.

- No `src` (empty, `null`, `undefined`): a `<p class="m-media-fallback">` with `fallback` or "No media".
- `kind` resolves to `"image"` (the default), `"video"` or `"audio"`; `"auto"` calls `mediaKind(src)`.
- Image: `<img loading="lazy" decoding="async">` with `alt` (default `""`).
- Video: `<video>` with `controls` (unless `controls={false}`), `playsinline`, `preload="metadata"` (only the
  first bytes load until played), `poster`, and `autoplay` / `loop` / `muted` when set.
- Audio: `<audio>` with `controls`, `preload="auto"`, `autoplay` / `loop` when set.
- The element sits in a centred `.m-media-wrap`. If it fires `error`, it is replaced by a
  `<p class="m-media-fallback" role="status">` with `fallback` or "Could not load media".
- Addresses pass through March's URL check: `http(s)`, relative and `blob:` URLs work; anything else (a `javascript:` URL)
  is replaced by `about:blank`.

## Props

- `src` (required) — address of the file; accepts a signal. Empty shows the "no media" text.
- `kind` — `"image"` (default), `"video"`, `"audio"` or `"auto"` (from the extension).
- `alt` — alternative text of an image. Default `""` (decorative).
- `poster` — image shown before a video plays.
- `controls` — native player controls for video and audio. Default `true`.
- `autoplay` — starts by itself. Default `false`. Browsers usually allow it only when the media is muted.
- `loop` — plays again from the start. Default `false`.
- `muted` — a video starts muted. Default `false`.
- `size` — `"sm"`: a 4 rem square thumbnail (cropped); `"md"`: at most 12 rem tall. Default: up to 75 % of the
  viewport height.
- `fallback` — text or a node for "failed" and "no src"; accepts an accessor. Defaults translated.
- `class` — extra classes on the media element itself (not on the wrapper).

## Example

```tsx
import { Media, Empty, openMedia, Button } from "march/ui";
import { image } from "march/icons";

function Attachment(props: { file: { url: string; name: string } }) {
  return <figure>
    {/* the kind comes from the extension: .mp4 plays, .jpg shows, .mp3 gets an audio player */}
    <Media src={props.file.url} kind="auto" alt={props.file.name} size="md"
      fallback={<Empty icon={image} title="The file is gone" />} />
    <figcaption>
      {props.file.name}
      <Button variant="link" on:click={() => openMedia(props.file.url, { title: props.file.name })}>Open</Button>
    </figcaption>
  </figure>;
}
```

## Accessibility and keyboard

Images take `alt`: describe them, or leave `""` when the caption next to them says it all. Video and audio keep the
browser's own controls, which are keyboard and screen reader friendly. A failed load is shown as a `role="status"`
message, so screen readers announce it. Do not autoplay sound: people using screen readers lose their speech under
it.

## Common mistakes

- Expecting `kind="auto"` to detect a file served without an extension (`/files/123`): it falls back to `"image"`;
  pass `kind` yourself.
- Passing `muted` for an audio clip: only video gets the `muted` attribute.
- Changing `src` on a playing video and expecting playback to continue: a new element is built, playback restarts.
- Putting `class` on Media to size the wrapper: it goes on the `<img>` / `<video>` / `<audio>`.
