# LyricCard

A shareable card with a few lines of a song (or a quote from a podcast), drawn in the colors of the cover
(`coverPalette` from march/av/palette; a calm fallback without one). Square, story (9:16) or wide (16:9); title and
artist with a small cover, a large opening quote mark, a soft gradient and film grain. The card in the page is a DOM
preview; `toImage({ type, scale })` draws the same card on a canvas (text wrapped and fitted to the card, the page's
own font, no screenshot library) and gives a Blob. Download and Share (the system sheet with the file) use it.

```tsx
<LyricCard lines={"Üsküdar'a gider iken\naldı da bir yağmur"} title="Üsküdar'a Gider İken" artist="Anonim" cover="/media/cover-1.jpg" />
<LyricCard track={track} from={42} to={51} layout="story" align="center" brand="hadi.app" onReady={(c) => (card = c)} />
const blob = await card.toImage({ type: "image/jpeg", scale: 0.5 })     // 540 × 960
```

## Props

| Prop | |
|---|---|
| `lines` | The lines: text (split at new lines) or a list. |
| `track` / `from` / `to` | Lines from a CueTrack or cues (march/captions) overlapping `from`–`to` seconds (when `lines` is not given). |
| `title` / `artist` | Song or episode and artist or speaker, in the header. |
| `cover` | Cover URL: the thumbnail and, without `palette`, the colors (`coverPalette`). |
| `palette` | Your colors `{ bg, fg, accent, muted, onAccent, dark }`, merged over the cover's (or the fallback). |
| `layout` | `square` (default, 1080×1080), `story` (1080×1920), `wide` (1920×1080). |
| `align` | `start` (default) or `center`. |
| `grain` / `gradient` | Film grain and the accent gradient (both default `true`). |
| `quote` | The opening quote mark: `true` ("“"), `false`, or your own text. |
| `brand` | A small line at the bottom (your app's name). |
| `font` | Font family for the card and the image (default: the page's). |
| `width` | Preview width (CSS length, default `20rem`). |
| `download` / `share` | The buttons (both default `true`; Share only where the browser can share files). |
| `fileName` / `image` | File name (default the title) and image options `{ type, scale, quality }`. |
| `motion` | Lines rise in one by one; `false` (or reduced motion) shows them at once; or `(lineEl, index) => void`. |
| `labels` | `{ download, share, card }` (card: the start of the accessible name, "Lyric card"). |
| `onReady` | Gets `{ toImage(o), palette() }`. |
| `onExport` | `(blob, "download" | "share")`. |
| `class` | Extra classes; other attributes go to the root. |

Also exported: `lyricCardImage(spec, options)` (the image without a component), `drawLyricCard(ctx, spec, w, h)` (on
your own canvas), `linesFromCues(track, from, to)`, `wrapText(measure, text, width)`, `LYRIC_CARD_SIZES`.

A cover from another origin must allow CORS to be drawn into the image; without it the image is made without the
cover (the preview still shows it).

## Accessibility

- The card is one `img` with a name: "Lyric card: line one / line two — Title, Artist"; its parts are hidden.
- Text colors are contrast-checked by the palette (fg and muted ≥ 4.5:1 on the background).
- Download and Share are Buttons with a busy state while the image is drawn. Right-to-left pages draw right to left.

## Composed of

Button (Download, Share), Picture (the cover thumbnail).
