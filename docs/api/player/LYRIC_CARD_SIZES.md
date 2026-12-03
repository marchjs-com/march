`LYRIC_CARD_SIZES` lists the pixel size of each `LyricCard` layout at scale 1: `square` 1080 × 1080, `story` 1080 × 1920 (9:16) and `wide` 1920 × 1080 (16:9). The short side is always 1080 pixels.

## When to use

- Making your own canvas or export for a card, with the same proportions as `LyricCard`.
- Checking an image's size against what a social network expects.
- Reading the aspect ratio of a layout for CSS.

## How it works

A constant record from a layout name to `[width, height]`. `lyricCardImage()` multiplies it by `options.scale` (default 1; 2 gives 2160 × 2160 for a square) and `drawLyricCard()` draws on whatever size you give it, so this table is the starting point, not a limit.

## Example

```tsx
import { LYRIC_CARD_SIZES } from "march/player";

const [w, h] = LYRIC_CARD_SIZES.story; // 1080, 1920
const ratio = w / h; // 0.5625

// a canvas for a 2x square card
const [sw, sh] = LYRIC_CARD_SIZES.square;
const canvas = Object.assign(document.createElement("canvas"), { width: sw * 2, height: sh * 2 });
```

## Common mistakes

- Changing the entries to resize cards: the record is a shared default. Use the `scale` option of the image instead.
- Assuming the array is `[height, width]`: it is `[width, height]`.
