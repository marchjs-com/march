`LyricCard` is a shareable card with a few lines of a song (or a quote from a podcast), drawn in the colours of the cover. It comes in three layouts: square, story (9:16) and wide (16:9), with a title and artist beside a small cover, a large opening quote mark, a soft gradient and film grain.

## When to use

- "Share this lyric" or "share this quote" on a music or podcast page.
- Making images for social networks from a moment of a track (`linesFromCues()` picks the lines).
- Not for showing synced lyrics while playing: use `LyricsView`.

## How it works

The card on the page is a DOM preview. `toImage({ type, scale })` (through `onReady`) draws the same card on a canvas, wrapping and fitting the text to the card with the page's own fonts, and returns a `Blob`; no screenshot library is used. Download and Share (the system share sheet with the file) use it. The colours come from `coverPalette` of `march/av/palette` (a calm dark fallback when there is no cover or it cannot be read). Lines can be given as `lines` (a list or a text), or as a `track` with `from` and `to` seconds. The same drawing is available as `drawLyricCard()` and `lyricCardImage()`, and the size of each layout as `LYRIC_CARD_SIZES`.

## Props

- `lines`: The lines: text (split at new lines) or a list.
- `track`: Lines from a CueTrack or cues (march/captions), between `from` and `to`.
- `from`: Start of the chosen range (seconds).
- `to`: End of the chosen range (seconds).
- `title`: Song or episode title.
- `artist`: Artist or speaker.
- `cover`: Cover image URL: the thumbnail and (without `palette`) the colors.
- `palette`: Your colors (merged over the cover's).
- `layout`: square (default), story (9:16) or wide (16:9).
- `align`: Text alignment: start (default) or center.
- `grain`: Film grain (default true).
- `gradient`: Soft gradient in the accent color (default true).
- `quote`: The opening quote mark: true (default "“"), false, or your own text.
- `brand`: A small line at the bottom (your app's name).
- `font`: CSS font family for the card and the image (default: the page's).
- `width`: Preview width (CSS length, default 20rem).
- `download`: The Download button (default true).
- `share`: The Share button where the browser can share files (default true).
- `fileName`: File name without extension (default from the title).
- `image`: Image options for Download / Share.
- `motion`: Lines rise in one after another; false (or reduced motion) shows them at once. Or `(lineEl, index) => void`.
- `labels`: Own texts: download, share, card (the image's accessible name), failed.
- `onReady`: Gets `{ toImage, palette }` once drawn.
- `onExport`: Called with the image after Download or Share.
- `class`: Extra classes on the root.

## Example

```tsx
import { LyricCard, linesFromCues } from "march/player";

export const Quote = () => (
  <LyricCard lines={"First line\nSecond line"} title="Song" artist="Band" cover="/cover.jpg" layout="square" />
);

// the lines of a moment of a track
export const Moment = (p: { track: any }) => (
  <LyricCard track={p.track} from={42} to={51} layout="story" title="Song" artist="Band" />
);
```

## Common mistakes

- Using a cover from another site without CORS headers: the page preview shows it, but the exported image leaves it out.
- Choosing too many lines: text is fitted to the card, but a long text becomes small. Pick three or four lines.
- Expecting `Share` everywhere: the system share sheet with files exists only in some browsers; Download always works.
