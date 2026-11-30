`SplitFlap` draws a split-flap board, the clattering departure board of a railway station or an airport. Each cell is
a reel of flaps (a blank, the letters, digits and a few signs). When the value changes, every cell flips forward one
flap at a time until it shows its new character, the cells starting one after another, and the top half of each flap
folds over the hinge on the motion engine. Screen readers get the text once, never the flaps on the way.

## When to use

- Letters and words that change now and then and should feel like a station board: a destination, a gate, a status,
  a word of the day: **SplitFlap**.
- Numbers only (a counter, a clock): **Odometer** with `variant="flip"`, or **FlipClock**. They roll digits up and
  down; a split-flap reel only turns forward.
- A long or scrolling message: **DotMatrix**.
- Text that changes many times a second: plain text; a board needs time to turn.

## How it works

`SplitFlap` returns a `<span class="m-flap">` with one `m-flap-cell` per character and a visually hidden text for
screen readers. Cells are created once and reused while their number stays the same.

- **The text.** `value` is turned into a string. With a reel that has no lower-case letters (the default
  `FLAP_REEL`), it is upper-cased in the page's language, so `i` becomes `İ` on a Turkish page. It is cut or padded
  with the blank flap to `length` cells and placed by `align`.
- **Turning.** For each cell the target is the character's position on the reel. The reel only moves forward: going
  from `Z` to `A` passes the digits and signs and wraps round through the blank. Each flap takes `flapTime` ms; a still
  cell waits `index × stagger` ms before it starts. A new value in the middle of a turn keeps every reel turning from
  the flap it shows, as a real board does.
- **Characters not on the reel** (an emoji, a letter missing from your own `chars`) are shown at once, without flaps.
- One frame loop on the motion engine drives every moving cell, so global speed, pause, reduced motion and off-screen
  pausing apply; it stops when all cells have settled and when the component is removed.
- The first value, and cells added when `length` grows, appear at once; only later changes flap. `motion={false}`
  or reduced motion makes every change appear at once.

## Props

- `value` — the text (live); a number is written as it is.
- `length` — number of cells; longer text is cut, shorter text padded. Default: as many as the text (at least 1).
- `align` — `"start"` (default), `"center"` or `"end"` for text shorter than `length`. It counts from the left.
- `chars` — the reel, in turning order, the blank first. Default `FLAP_REEL`. A reel with lower case keeps the case.
- `flapTime` — ms per flap. Default 70 (minimum 10).
- `stagger` — ms between neighbouring cells as they start. Default 45.
- `size` — `"sm"`, `"md"` (default), `"lg"`, or the cell height in px (8–400).
- `color` — theme colour token of the characters. Default: the board's white ink.
- `frame` — the board around the cells. Default true.
- `live` — `"polite"` announces the text in a live region once the board has settled; `"off"` (default) does not.
- `motion` — `false` / `"none"`: no flapping.
- `label` — accessible name before the text. Default "Board".
- `class` — extra class on the root.

## Events

- `onSettle(text)` — every cell has reached its character after a flapping change; receives the shown text, trimmed.
  It also fires when the text changes with motion off or reduced motion (once per text). It is not called for the first
  text.

## Example

```tsx
import { SplitFlap } from "march/data";
import { For } from "march";

function DepartureBoard(props: { flights: () => { id: string; time: string; city: string; gate: string }[] }) {
  return <div class="board">
    {/* a timetable is one board per field, so columns stay aligned */}
    <For each={props.flights} key="id">{(f) => <div class="board-row">
      <SplitFlap value={() => f().time} length={5} size="sm" />
      <SplitFlap value={() => f().city} length={12} size="sm" label="Destination" />
      <SplitFlap value={() => f().gate} length={3} align="end" size="sm" color="warning" label="Gate" />
    </div>}</For>
  </div>;
}
```

## Accessibility and keyboard

The cells are hidden from screen readers; a visually hidden text says "<label>: <text>" (`Board: İSTANBUL`) with the
target text at once, so the flaps on the way are never read. With `live="polite"` that text sits in a polite live
region and is filled only when the board has settled, so the change is announced once. The board is not focusable.
The cards stay dark in both themes; choose a `color` that keeps contrast on them.

## Common mistakes

- Expecting lower case to show with the default reel: the text is upper-cased. Pass your own `chars` with lower case.
- A reel without the blank first: the first flap is used for padding; put a space first.
- Long `length` with a large reel and a slow `flapTime`: a cell may have to pass 50 flaps; keep boards short or speed
  them up.
- Using `onSettle` as "value changed": it fires once per new text (with motion off it fires as soon as the text is shown),
  but not for the first text. Watch the value itself for changes.
