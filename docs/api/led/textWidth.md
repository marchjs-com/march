`textWidth(text, options?)` tells you how many LEDs wide a text is in a pixel font, before you draw it. It answers the
layout questions of LED screens: does this fit on a 32-LED board, how many columns should the screen have, where do I
start drawing to center it. It uses the same rules as `layoutText` (proportional letters, fixed-width digits,
`:emoji:` tokens, fallbacks), so the number always matches what will be drawn.

## When to use

- Sizing a screen to its text, centering or right-aligning text in your own LedMatrix drawing, or checking whether a
  message fits before choosing between PixelFont and a scrolling LedBoard: **textWidth**.
- You also need the pixels: call `layoutText` once and read `frame.cols`; do not measure and lay out separately.

## How it works

It lays the text out with `layoutText` and returns the frame's `cols`. That means it costs a full layout (a new frame
is allocated and the glyphs drawn): fine for occasional checks, wasteful in a loop over many strings every animation
frame. The height is always 8 LEDs (`PIXEL_FONT_HEIGHT`), so only the width is returned.

## Parameters

- `text` — the text to measure.
- `options` — the same as `layoutText`: `font` (`"5x7"` default, `"8x8"`), `spacing` (default 1), `space` (default 3,
  4 in "8x8"). `rgb` and `time` do not change the width.

## Returns

The width in LEDs (a whole number; 0 for an empty string).

## Example

```tsx
import { If, Else } from "march";
import { PixelFont, LedBoard, textWidth } from "march/led";

// a door sign: short names stand still, long ones scroll
function DoorSign(props: { name: string }) {
  const COLS = 48;
  const fits = () => textWidth(props.name, { font: "8x8" }) + 2 <= COLS;   // +2: PixelFont's margin of 1 on each side
  // If re-checks fits() when the name changes and swaps the two components
  return <If when={fits()}>
    <PixelFont text={props.name} font="8x8" cols={COLS} color="amber" />
    <Else><LedBoard text={props.name} font="8x8" cols={COLS} rows={10} color="amber" /></Else>
  </If>;
}
```

## Common mistakes

- Forgetting the options: a width measured in "5x7" is wrong for text drawn in "8x8" or with other spacing. Pass the
  same options you draw with.
- Comparing with a scaled screen: LedBoard draws each font pixel as `scale` LEDs (2 on 16 rows), so the text there is
  `textWidth × scale` wide.
