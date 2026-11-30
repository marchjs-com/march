`layoutText(text, options?)` turns a string into LED pixels: it draws the text in one of March's pixel fonts into a new
`LedFrame` exactly as wide as the text and 8 LEDs high, and tells you where each letter landed. It is the text engine
behind PixelFont and LedBoard, exported so you can put text into your own LED drawings: a label above a chart, a
score next to a sprite, text you animate yourself.

## When to use

- Text inside a custom LED picture you compose with `blit`: **layoutText**.
- Just showing text: **PixelFont** (still) or **LedBoard** (moving) do the layout for you.
- Only the width (to center, to check whether it fits): `textWidth`. Several lines that fit a width: `wrapText`.

## How it works

- The text is split into graphemes, so a Turkish letter with its mark or a combined character stays one unit, and
  `:name:` tokens whose name is a known sprite become pixel emoji (unknown names stay as letters).
- Each letter is drawn from the font: rows 0–6 hold the letter, row 7 descenders and cedillas (ç, ş, g, y). Letters
  are trimmed to their drawn width; digits keep a fixed width of 5 (6 in "8x8") so numbers line up.
- A missing character falls back to its base letter (é → e), then to "?". A space (or a no-break space) is `space`
  LEDs wide, and `spacing` LEDs separate every two items.
- Emoji are trimmed to their lit columns and vertically centered; they keep their palette colors. Animated emoji are
  drawn at `time`.
- Every call allocates a new frame; cache the result when the text does not change.

## Parameters

- `text` — the text to lay out (`null` / `undefined` give an empty frame).
- `options.font` — `"5x7"` (default) or `"8x8"` (bolder).
- `options.spacing` — LEDs between items. Default 1.
- `options.space` — width of a space. Default 3, or 4 with "8x8".
- `options.rgb` — color of the letters as a stored color from `ledColor`; default 0, the screen's color.
- `options.time` — clock time in ms used to pick the frame of animated emoji. Default 0.

## Returns

`{ frame, parts }`: `frame` is the `LedFrame` (`cols` = text width, `rows` = 8); `parts` lists each letter or emoji as
`{ text, x, w, emoji }`: its source text, its first column, its width and whether it is an emoji. Use `parts` for
carets, highlighting one letter or typewriter effects.

## Example

```tsx
import { LedMatrix, ledFrame, blit, layoutText, ledColor } from "march/led";

// a score panel: two team names and a live score, centered on one 48 × 8 screen
function ScorePanel(props: { home: number; away: number }) {
  const picture = () => {
    const f = ledFrame(48, 8);
    const left = layoutText("EV", { rgb: ledColor("#ffd23f") });
    const score = layoutText(`${props.home}:${props.away}`, { font: "8x8" });
    const right = layoutText("DEP", { rgb: ledColor("#4aa8ff") });
    blit(f, left.frame, 0, 0);
    blit(f, score.frame, Math.floor((48 - score.frame.cols) / 2), 0);
    blit(f, right.frame, 48 - right.frame.cols, 0);
    return f;
  };
  return <LedMatrix frame={picture} pitch={6} label={`Home ${props.home}, away ${props.away}`} />;
}
```

## Common mistakes

- Passing a hex string as `rgb`: convert it with `ledColor`.
- Expecting line breaks: `"\n"` is not a line break here (it is drawn as "?"). Split lines with `wrapText` and lay
  each out separately.
- Laying out in every animation frame text that never changes: compute it once.
