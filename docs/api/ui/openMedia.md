`openMedia(src, options?)` opens a media file in a modal dialog: click a thumbnail, an attachment or a "Preview" link
and the image, video or audio appears large, with its title, a close button and the usual dialog behaviour (focus
trap, Escape, focus returned afterwards). Inside the dialog it draws a `Media`, so the kind is guessed from the
extension by default and a file that fails to load shows a message instead of an empty box. It is a function, not a
component: call it from an event handler.

## Parameters

- `src` — address of the file.
- `options` — all optional:
  - `title` — the dialog's title. Default "Preview" (translated). Use the file name or the caption.
  - `kind` — `"auto"` (default: from the extension), `"image"`, `"video"` or `"audio"`.
  - `alt` — alternative text of an image.
  - `poster` — image shown before a video plays.
  - `size` — dialog size: `"sm"`, `"md"`, `"lg"` (default) or `"full"`.
  - `autoplay` — start a video or audio at once. Default `false`.
  - `fallback` — text or node shown when the file fails to load. Default "Could not load media".

## Returns

A `Promise` that settles when the dialog closes. The viewer has no buttons that return a value, so it resolves to
`undefined`; await it when you want to do something after the preview was closed (refocus a list item, mark the file
as seen).

## How it works

It calls `openDialog` with a `Media` as content (`controls` on). Video and audio show the browser's player controls
and are not looped or muted. The media element is removed when the dialog closes, which stops playback.

## Example

```tsx
import { openMedia, Picture, Button } from "march/ui";

function Thumb(props: { file: { url: string; thumb: string; name: string } }) {
  const open = async () => {
    // wait for the viewer to close, then mark the file as seen
    await openMedia(props.file.url, { title: props.file.name, alt: props.file.name, autoplay: true });
    console.log("seen", props.file.name);
  };
  return <Button variant="ghost" class="thumb" on:click={open} aria-label={`Open ${props.file.name}`}>
    <Picture src={props.file.thumb} alt="" width={160} height={120} fit="cover" />
  </Button>;
}
```

## Common mistakes

- Calling it during rendering instead of in a handler: it opens a dialog every time the code runs.
- Relying on `kind="auto"` for URLs without an extension: pass `kind`.
- Autoplaying sound without a click: browsers block audible autoplay; `autoplay` works best right after the click that
  opened the dialog.
