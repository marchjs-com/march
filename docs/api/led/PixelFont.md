`PixelFont` writes text in a pixel font on a small LED screen that is exactly as wide as the text. The fonts are
March's own drawings: `"5x7"`, which has every Turkish letter (Ç Ğ İ Ö Ş Ü ç ğ ı ö ş ü, Â â) plus ₺ and €, and
`"8x8"`, the same letters one column bolder. Letters are proportional (an "i" is narrow, an "m" wide), digits are all
the same width so a changing number does not jump, and `:heart:` puts a pixel emoji in the line. It is the still
member of the LED family: a label, badge, price or heading in an LED style.

## When to use

- Text that stands still on an LED screen: **PixelFont**.
- Text that scrolls, types, blinks, or alternates with other scenes: **LedBoard**.
- Your own layout of several lines or text mixed with drawings: lay the text out with `layoutText` / `wrapText` and
  draw on a **LedMatrix**.
- Body text, anything people read at length: normal HTML text. An LED font is decoration, and a canvas cannot be
  selected, zoomed as text or translated by the browser.

## How it works

`PixelFont` runs once and computes a frame whenever `text` or a layout prop changes: it calls `layoutText` (one line,
8 LEDs high: rows 0–6 hold the letters, row 7 descenders and cedillas), adds `margin` LEDs around it and places it in
the screen. That frame is shown by an `LedMatrix`, which repaints only the LEDs that changed, so updating a number
every second is cheap.

- Width: the text's width plus `2 × margin`, or `cols` when given (the text is then placed by `align`, and clipped if
  it is wider). Height: always `8 + 2 × margin` rows.
- A character the font does not have falls back to its base letter (é → e, Å → A), then to "?".
- `:name:` is a pixel emoji only when the name is a built-in or registered sprite (the name may use capitals, digits,
  `-` and `_`); otherwise the text stays as typed and is spoken as written.
  Animated emoji are drawn on their first frame (PixelFont does not animate).
- The accessible name is the text itself, with known `:name:` tokens read as their names (`:thumbs-up:` → "thumbs up");
  an unknown token is spoken as written.

## Props

- `text` — the text (a string or number). `:name:` shows a pixel emoji (see `LED_SPRITE_NAMES`). One line: there is
  no wrapping.
- `font` — `"5x7"` (default) or `"8x8"` (bolder, one column wider per letter).
- `spacing` — LEDs between letters. Default 1.
- `ink` — the letters' color as `"#rgb"` / `"#rrggbb"`; default the screen's color. Emoji keep their own colors.
  Only visible when `color` is `"rgb"` (the default).
- `cols` — fixed screen width in LEDs; default the text width plus margins. Useful for a column of badges with equal
  widths, or a counter that should not resize.
- `align` — where the text sits in a wider screen: `"start"`, `"center"` (default) or `"end"`.
- `margin` — empty LEDs around the text on every side. Default 1.
- `label` — accessible name, when the text alone is not enough ("7" → "7 people waiting").
- `class` — extra classes on the root (it also carries `m-pixel-font`).
- `shape`, `gap`, `roundness`, `bloom`, `ghost`, `scanlines`, `color`, `panel`, `pitch` — the LED look, as on
  LedMatrix.

Every prop except `class` accepts a plain value or a signal.

## Example

```tsx
import { onCleanup } from "march";
import { PixelFont } from "march/led";

function QueueBadge(props: { waiting: number }) {
  let $now = new Date();
  const id = setInterval(() => { $now = new Date(); }, 1000);
  onCleanup(() => clearInterval(id));
  const hhmm = () => `${String($now.getHours()).padStart(2, "0")}:${String($now.getMinutes()).padStart(2, "0")}`;
  return <div class="queue">
    <PixelFont text="Sıradaki :bell:" color="amber" pitch={6} />
    {/* fixed width: the badge keeps its size whether 7 or 17 people wait */}
    <PixelFont text={props.waiting} cols={16} align="end" font="8x8" ink="#3ddc84"
      label={`${props.waiting} people waiting`} pitch={6} />
    <PixelFont text={hhmm()} shape="square" panel="theme" pitch={4} />
  </div>;
}
```

## Accessibility and keyboard

The screen is `role="img"` named by `label` or by the text. Screen readers hear the words, not "LED display". It has
no keyboard behaviour and does not move. Keep important information also available as real text when users may need
to copy or translate it.

## Common mistakes

- Expecting long text to wrap or scroll: PixelFont is one line. Use LedBoard to scroll, or `wrapText` with your own
  LedMatrix for several lines.
- Setting `cols` smaller than the text: the text is clipped at the edge, without an ellipsis.
- Writing an emoji character ("❤") instead of `:heart:`: the font has no glyph for it and draws "?".
- Using `ink` with `color="amber"`: single-color screens ignore per-LED colors.
