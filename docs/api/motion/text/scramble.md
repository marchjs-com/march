`scramble(el, options?)` shows every character as a random glyph and lets them settle into the real text one by one,
like a hacker terminal decoding a message. The text on screen changes, but the accessible copy always holds the real
text.

## When to use

- A tech or "decoding" reveal of a heading, a code or a status: **scramble**.
- Characters that stay hidden until they resolve, from random order: **decode** (binary), **matrix** (green glyphs).
- A board with flipping letters: **splitFlap**. Typing: **typewriter**. A number counting up: **counter**.

## How it works

`scramble` splits the text into characters and runs one 0..1 value on the motion engine's clock. Every character
shows a random glyph from a character set (default `ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=?`) that changes about
every 50 ms, not every frame, so it reads as flicker rather than noise. Each character settles on its real letter at a
time that depends on its rank: the first at about 15% of the duration, the last at 100%. Before measuring, every
character is pinned to its own width (`pin`), so the line does not jitter while glyphs of different widths cycle.
Defaults: 1400 ms, `"linear"` easing. At the end the plain text returns (`keep` false).

Options: `chars` (the glyphs used while unresolved) and the shared `TextOptions` (`duration`, `easing`, `delay`, `from`
to resolve from the end, centre or randomly, `out`, `essential`). `stagger` has no effect: the resolve order comes
from the ranks. It returns a `TextAnimation`. With reduced motion the real text appears at once.

## Example

```ts
import { scramble } from "march/motion/text";

const status = document.querySelector<HTMLElement>(".status")!;

// Resolve from the end, using only digits and symbols
scramble(status, { from: "end", chars: "0123456789#$%", duration: 1800 });
```

## Common mistakes

- Giving `chars` that is empty: there would be nothing to cycle through. Provide at least a few glyphs.
- Using it on large paragraphs: every character is updated every ~50 ms. Keep it to a line or two.
- Putting wide emoji in `chars`: the character is pinned to its original width, so wider glyphs may overflow.
