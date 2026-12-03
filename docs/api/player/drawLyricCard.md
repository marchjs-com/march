`drawLyricCard(ctx, spec, width, height)` draws a lyric card on a 2D canvas context: a gradient from the cover palette, the quote mark, the lines of the song fitted to the card, a small cover with the title and artist, film grain and an optional brand line. `LyricCard`'s export and `lyricCardImage()` use it; call it yourself to draw into your own canvas.

## When to use

- A custom export (a different image type, a video frame, an offscreen canvas).
- Drawing several cards onto one sheet.
- For a plain Blob, call `lyricCardImage()`, which makes the canvas and fonts ready for you.

## Parameters

- `ctx`: a `CanvasRenderingContext2D`. Size the canvas yourself to `width` and `height`.
- `spec`: a `LyricCardSpec`: `lines`, `palette` (a `CoverPalette`: `bg`, `fg`, `accent`, `muted`, `onAccent`, `dark`), `layout` (`square`, `story` or `wide`), and optionally `title`, `artist`, `align` (`start` or `center`), `grain`, `gradient`, `quote` (the opening mark, `""` for none), `brand`, `font` (a CSS family, default the page's), `cover` (an already loaded image source) and `rtl`.
- `width`, `height`: the drawing size in pixels, usually `LYRIC_CARD_SIZES[layout]` times a scale.

## Returns

Nothing (it draws). Text is fitted and wrapped to the card; the grain is seeded, so the same card gives the same pixels each time. The cover must be loaded already; a cross-origin image without CORS taints the canvas and later reading fails.

## Example

```tsx
import { LYRIC_CARD_SIZES, drawLyricCard } from "march/player";

const [w, h] = LYRIC_CARD_SIZES.square;
const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });

await document.fonts.ready;
drawLyricCard(canvas.getContext("2d")!, {
  lines: ["I walked the long way home", "just to hear it again"],
  title: "Long Way", artist: "The Band", layout: "square", brand: "my-app.com",
  palette: { bg: "#1f2430", fg: "#f4f5f7", accent: "#8ab4ff", muted: "#a9afbb", onAccent: "#0b1020", dark: true },
}, w, h);
```

## Common mistakes

- Passing an image URL as `cover`: it takes a loaded `CanvasImageSource`; `lyricCardImage()` is the one that loads URLs.
- Drawing before the fonts are ready: wait for `document.fonts.ready` or the text will use a fallback font.
