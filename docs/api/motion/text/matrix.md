`matrix(el, options?)` reveals the text the way the "digital rain" of a hacker movie does: each character first appears
as a glowing green glyph (half-width katakana and digits), flickers, and then turns into its real letter in the
text's own colour.

## When to use

- A cyber, terminal or "access granted" heading: **matrix**.
- Same idea in plain ones and zeros: **decode**. All characters visible from the start, no green: **scramble**.
- A mechanical board instead of glitchy glyphs: **splitFlap**.

## How it works

`matrix` splits the text into characters and runs one 0..1 value on the motion engine's clock. The order is random
(`from: "random"` by default). Each character has a resolve time; for roughly the 35% of the duration before it, it is
"on": visible, showing a random glyph from `ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789` (changing about every 50 ms), coloured `#22c55e`
with a green `text-shadow` glow. Before that it is hidden (`visibility: hidden`, so layout is kept), and after it the
real letter shows in the normal colour. Characters are pinned to their own width so the layout does not move.
Defaults: 1800 ms, `"linear"`. At the end the plain text returns (`keep` false). The accessible copy of the text is
untouched.

Options: `chars` (the glyphs while on), and the shared `TextOptions` (`duration`, `easing`, `delay`, `from`, `out`,
`essential`); `stagger` has no effect. It returns a `TextAnimation`. With reduced motion it jumps to the real text.

## Example

```ts
import { matrix } from "march/motion/text";

const title = document.querySelector<HTMLElement>(".terminal-title")!;
title.style.fontFamily = "ui-monospace, monospace";

// Resolve left to right instead of randomly, and a bit slower
matrix(title, { from: "start", duration: 2400 });
```

## Common mistakes

- Expecting the glyph colour to follow your theme: the green is fixed (`#22c55e`). Only the resolved text keeps its colour.
- A proportional font: pinned widths keep the line steady, but a monospaced font looks closest to the film.
