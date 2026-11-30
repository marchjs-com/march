`odometer(el, options?)` rolls every digit of a number like the wheels of a mechanical counter: each digit sits in a
tall column of numbers that slides up until the right digit is in the window. Non-digits (commas, currency signs,
letters) stay where they are.

## When to use

- A year, a counter, a price or a score that should "tick over" on arrival: **odometer**.
- A smoothly counting, locale-formatted number ("12.500" counting up from 0): **counter**.
- Characters flipping through letters: **splitFlap**.

## How it works

`odometer` always splits the text into characters (it ignores `by`). For each character that is a single digit it
builds a column of 20 numbers (0-9 twice) inside the character, clipped to a window one line tall
(`height: 1.2em`, `overflow: hidden`), and animates the column with `translateY` from `0em` to `-(10 + digit) * 1.2em`.
So every digit starts on 0 and ends on its real value, after turning at least one full wheel; a 7 rolls further than a
0. The characters are staggered from the end (`from: "end"`), so the last digit (the ones) starts first and the
leading digit last. Defaults: 1800 ms, `"expo"` easing, 90 ms stagger. At the end the plain text returns (`keep`
false); `{ out: true }` plays it backwards and leaves the wheels at 0. The accessible copy of the number is untouched,
so screen readers hear "2026", not the wheels.

Options are the shared `TextOptions` (`duration`, `stagger`, `easing`, `delay`, `from`, `out`, `essential`). It
returns a `TextAnimation`. With reduced motion the number appears at once.

## Example

```ts
import { odometer } from "march/motion/text";

const year = document.querySelector<HTMLElement>(".year")!;
year.textContent = "2026";

// Start from the left digit instead, and slow down
odometer(year, { from: "start", duration: 2400, stagger: 120 });
```

## Common mistakes

- Expecting a count from a custom start value: the wheels always start at 0. Use `counter` with `start` for that.
- Using a font with proportional digits: the digits get different widths, so columns misalign. Prefer
  `font-variant-numeric: tabular-nums`.
- Using it on text without digits: it does nothing visible.
