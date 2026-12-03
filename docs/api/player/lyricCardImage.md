`lyricCardImage(spec, options?)` draws a lyric card and returns it as an image `Blob`, ready to download, upload or share. It is what the Download and Share buttons of `LyricCard` call. No screenshot library is involved: the card is drawn on a canvas with the page's own fonts.

## When to use

- A "Share as image" button in your own UI.
- Making card images in bulk (one per quote of a podcast).
- To show the card in the page, use the `LyricCard` component; its `toImage()` is the same function bound to its content.

## Parameters

- `spec`: a `LyricCardSpec`, except that `cover` may also be a URL string, which is loaded for you (with `crossOrigin="anonymous"`). `lines`, `palette` and `layout` are required.
- `options.type`: `"image/png"` (default), `"image/jpeg"` or `"image/webp"`.
- `options.scale`: `1` is 1080 pixels on the short side (default 1; minimum 0.1).
- `options.quality`: JPEG / WebP quality from 0 to 1.

## Returns

A `Promise<Blob>`. It waits for the page's fonts first. If the cover cannot be drawn without tainting the canvas (another origin, no CORS), the card is drawn again without the cover so the export still works. It rejects when there is no 2D canvas or the canvas gives no image.

## Example

```tsx
import { lyricCardImage } from "march/player";

const blob = await lyricCardImage({
  lines: ["Every little thing", "is gonna be alright"],
  title: "Three Birds", artist: "Marley", layout: "story", cover: "/covers/three-birds.jpg",
  palette: { bg: "#2b3a1f", fg: "#f6f7ef", accent: "#c7e86b", muted: "#b9c3a6", onAccent: "#10190a", dark: true },
}, { type: "image/jpeg", scale: 0.5, quality: 0.9 });

const file = new File([blob], "card.jpg", { type: blob.type });
await navigator.share?.({ files: [file] });
```

## Common mistakes

- Expecting the cover to appear from any site: a cover from another origin without CORS headers is left out on purpose.
- Setting `quality` for PNG: it only affects JPEG and WebP.
