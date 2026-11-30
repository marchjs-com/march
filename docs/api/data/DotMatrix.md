`DotMatrix` draws an LED dot-matrix display: the destination board on the front of a bus, a stock ticker, a
scoreboard, a "now playing" sign. Text and numbers are written in a 5×7 dot font (printable ASCII, the Turkish
letters Ç Ğ İ Ö Ş Ü ç ğ ı ö ş ü and °, plus any glyphs you add) as lit dots over a faint grid of unlit ones, inside a
dark housing that stays dark in every theme. A new value appears with a wipe or a dissolve; text longer than the
window scrolls like a marquee.

## When to use

- A retro or signage look for short, changing text or numbers: departures, scores, prices, a status line:
  **DotMatrix**.
- Letters that flip on a station board: **SplitFlap**. Numbers on rolling drums: **Odometer**.
- Important information people must read quickly or copy (an error, an address): plain text. A dot font is slower to
  read, and a scrolling one even more so.

## How it works

`DotMatrix` returns a `<div class="m-dm">` holding one SVG whose viewBox is measured in dots (one unit per dot, 7
rows high). It never re-renders: two paths (the unlit grid and the lit dots) are recomputed when something changes.

- **Text.** `value` may be a string or a number; a number is formatted by `format` (default: `Intl.NumberFormat` in
  the page's language). Each character becomes 5 dot columns (`glyphOf`), with `spacing` empty columns between
  characters (`textColumns`). Unknown characters are drawn as a hollow box.
- **The window.** `columns` sets the width in characters; without it the window is as wide as the text. Shorter text
  is placed by `align`, which is logical: `"start"` is the right side on a right-to-left page.
- **Changes.** A new value moves from the old board to the new one: `"wipe"` column by column (from the start side),
  `"dissolve"` dot by dot in a fixed random order, or `"none"`. A value that arrives in the middle of a change starts
  from the board as it is.
- **Scrolling.** Text wider than the window scrolls left a whole dot column at a time, `speed` columns per second, in
  a loop with a three-character gap. A new text first stands still for `hold` ms. Scrolling pauses while the pointer
  is over the board (`pauseOnHover`), while `paused` is true, and while the board is off screen. It always runs left,
  because the font reads left to right.
- `motion={false}` or reduced motion: new values appear at once and the start of the text stands still.
- Timers and frame callbacks belong to the component and stop when it is removed.

## Props

- `value` — the text or number (live).
- `format` — `(n) => string` or `Intl.NumberFormat` options for numbers.
- `columns` — window width in characters. Default: as wide as the text (at least one character).
- `align` — `"start"` (default), `"center"` or `"end"` for text shorter than the window.
- `scroll` — `"auto"` (default, scroll text wider than the window) or `false` (cut it at the window's end).
- `speed` — scroll speed in dot columns per second. Default 18.
- `paused` — stop scrolling where it is. Default false.
- `pauseOnHover` — pause while the pointer is over the board. Default true.
- `hold` — ms a new text stands still before it scrolls. Default 1200.
- `spacing` — empty dot columns between characters, 0–4. Default 1.
- `glyphs` — your own characters, which win over the font: `{ "♥": [".#.#.", "#####", …] }` (7 rows of 5, any
  character other than space and `.` is lit) or 5 column numbers (bit 0 is the top row).
- `dot` — `"round"` (default) or `"square"`.
- `size` — `"sm"`, `"md"` (default), `"lg"`, or the dot pitch in px.
- `color` — theme colour token of the lit dots. Default: amber (the theme's warning colour).
- `transition` — `"wipe"` (default), `"dissolve"` or `"none"`. `duration` — its length in ms (420). `easing` — its
  easing name or token (`"out"`).
- `parts` — `{ off, glow, bezel }`: the unlit dots, the glow around lit dots, the dark housing. All on by default.
- `motion` — `false` / `"none"`: no transitions and no scrolling.
- `label` — accessible name before the text. Default "Display".
- `class` — extra class on the root.

## Example

```tsx
import { DotMatrix } from "march/data";
import { Button } from "march/ui";

function Departures(props: { next: () => { line: string; to: string; mins: number } }) {
  let $paused = false;
  const text = () => `${props.next().line} ${props.next().to}  ${props.next().mins} MIN`;
  return <div class="departures">
    {/* 16 characters wide: longer destinations scroll; the label tells screen readers what the board is */}
    <DotMatrix value={text} columns={16} label="Next bus" paused={$paused} transition="dissolve" />
    <Button variant="ghost" size="sm" pressed={$paused} on:click={() => { $paused = !$paused; }}>
      {$paused ? "Resume" : "Pause"}
    </Button>
  </div>;
}
```

## Accessibility and keyboard

The board is a `role="img"` named "<label>: <text>", for example "Next bus: 42 KADIKÖY 3 MIN". Screen readers hear the
whole text once, never the moving dots. It is not focusable. For long scrolling messages give people a pause control
(as in the example): hover pausing does not help keyboard or touch users. Pick a `color` with enough contrast on the
dark housing (amber, success, danger, info).

## Common mistakes

- Expecting other scripts (Cyrillic, Arabic) or emoji to work: characters outside ASCII and the Turkish set are boxes
  unless you add them with `glyphs`.
- Using a small `columns` for important text: scrolling text is hard to read; make the window wide enough when you
  can.
- Formatting a number into a string yourself and losing the locale: pass the number and use `format`.
- Forgetting `label`: "Display: 42" says nothing about what 42 is.
