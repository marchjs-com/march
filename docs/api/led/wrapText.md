`wrapText(text, cols, options?)` breaks text into lines that each fit in `cols` LEDs when drawn in a pixel font. LED
screens are narrow, so a sentence rarely fits on one line; wrapText gives you the lines to show one after another
(pages) or stacked (a multi-line sign, vertical scrolling). LedBoard uses it for its reduced-motion pages and for text
that scrolls up or down.

## When to use

- Showing a long message on a small screen without horizontal scrolling: split it with **wrapText**, then show the
  lines as pages or stack them on a LedMatrix with `layoutText`.
- Text that should simply scroll or page by itself: **LedBoard** already does this (`direction="up"`, or reduced
  motion).
- One line that may be too long: check with `textWidth`.

## How it works

- `"\n"` in the text always starts a new line (an empty line stays empty).
- Within a paragraph, words are separated at spaces and added to the current line while the line stays within
  `cols` (measured with `textWidth` and your `options`). Runs of spaces count as one.
- A word wider than `cols` on its own is cut into pieces that fit, at grapheme boundaries (an `:emoji:` token is
  never split). A single glyph wider than `cols` gets a line of its own, so the call always ends.
- Each line is measured with a full layout, so wrapping is not free: wrap once when the text changes, not every frame.

## Parameters

- `text` — the text to break.
- `cols` — the maximum line width in LEDs (on a scaled LedBoard: board columns ÷ scale).
- `options` — the same as `layoutText` (`font`, `spacing`, `space`): use what you will draw with.

## Returns

An array of line strings, in order. Lines keep their `:emoji:` tokens.

## Example

```tsx
import { onCleanup } from "march";
import { PixelFont, wrapText } from "march/led";

// a 40-LED notice that shows a long message page by page, every 2 seconds
function Notice(props: { message: string }) {
  let $page = 0;
  const pages = () => wrapText(props.message, 38);         // 40 minus PixelFont's 1-LED margins
  const id = setInterval(() => { $page = ($page + 1) % pages().length; }, 2000);
  onCleanup(() => clearInterval(id));
  return <PixelFont text={pages()[$page] ?? ""} cols={40} align="start" color="amber"
    label={props.message} />;
}
```

## Common mistakes

- A `cols` smaller than a single character (5 LEDs in "5x7", 6 in "8x8", up to 8 for an emoji): that character gets a
  line of its own and is wider than the screen (`wrapText("M", 3)` returns `["M"]`). Keep `cols` at 8 or more so
  every line fits.
- Measuring with one font and drawing with another: pass the same `options` to both.
- Wrapping inside a function that runs every animation frame: compute the lines when the text changes.
