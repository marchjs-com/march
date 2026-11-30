`splitFlap(el, options?)` turns the text into an airport-style flip board: every character cycles through a fixed
alphabet, like flaps turning over, and stops on its real letter. The text on screen changes while the accessible
copy keeps the real text.

## When to use

- Departure times, scores, counters of a station-board look ("KALKIŞ 09:45"): **splitFlap**.
- Random glyph noise instead of an orderly alphabet: **scramble**, **decode**, **matrix**.
- A real number rolling up: **counter** (a formatted value) or **odometer** (digit wheels).

## How it works

`splitFlap` splits the text into characters and runs one 0..1 value on the motion engine's clock. The board's
alphabet is the default `chars`, `" ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ0123456789"` (space, the Turkish uppercase letters
without Q, W, X, then digits). Each character steps through this set in order, around the whole set once plus up to
its target position, and lands on its real glyph when its time comes: the first at about 15% of the duration, the last
at 100%, in rank order. Characters are pinned to their own width so the board does not shift. Defaults: 2000 ms,
`"linear"` easing. At the end the plain text returns (`keep` false).

Options: `chars` (your own alphabet, in the order the flaps should turn) and the shared `TextOptions` (`duration`,
`easing`, `delay`, `from`, `out`, `essential`); `stagger` has no effect. A character that is not in `chars` (for
example a lowercase letter) cycles through the set and then shows itself, so write board text in uppercase. It returns
a `TextAnimation`. With reduced motion the final text shows at once.

## Example

```ts
import { splitFlap } from "march/motion/text";

const gate = document.querySelector<HTMLElement>(".gate")!;
gate.textContent = "KALKIŞ 09:45";

// A custom alphabet: only digits, so numbers flip through 0-9 only
splitFlap(document.querySelector<HTMLElement>(".platform")!, { chars: " 0123456789" });
splitFlap(gate, { from: "start", duration: 2400 });
```

## Common mistakes

- Lowercase text on a board with an uppercase alphabet: letters cycle through capitals and then pop to lowercase.
  Uppercase the string (or add your letters to `chars`).
- A `chars` string that does not start with a space: the board has no blank flap to start from.
