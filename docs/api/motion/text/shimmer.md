`shimmer(el, options?)` sweeps a light band across the text again and again, the way light glints over metal or a
"loading" skeleton. The letters keep their own colour; a brighter highlight just travels through them. It is a loop.

## When to use

- A premium-looking heading, a "pro" badge, a placeholder label that suggests loading: **shimmer**.
- A rainbow of colours instead of a highlight: **rainbow**. A highlight that runs once: **gradientSweep**.
- A soft halo behind text: **glow**.

## How it works

`shimmer` reads the element's computed text colour once, when it starts, and splits the text into lines (default
`by: "line"`). Each line gets a `background-image` of `linear-gradient(110deg, <colour> 35%, <lighter colour> 50%,
<colour> 65%)` that is 250% wider than the line, clipped to the text (`background-clip: text`) while the real `color`
becomes `transparent`. The lighter colour is `color-mix(in oklab, <colour> 20%, white)`. The effect animates
`backgroundPosition` from `100% 0%` to `-150% 0%`, so the band glides across. Defaults: `iterations: Infinity`,
1800 ms per pass, `"linear"` easing and a 160 ms stagger between lines. It runs until `stop()`, which restores the
plain text.

Options are the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `iterations`, ...).
Loops pause off screen and with "pause all"; with reduced motion they stay still. It returns a `TextAnimation`.

## Example

```ts
import { shimmer } from "march/motion/text";

const label = document.querySelector<HTMLElement>(".pro-label")!;

// A slower shine, three passes, then stop on its own
shimmer(label, { duration: 2600, iterations: 3 });
```

## Common mistakes

- Changing the text colour (a theme switch) while it runs: the colour is captured at the start, so call `shimmer`
  again to pick up the new one.
- Expecting it to work on a colour defined with a gradient or an image: it replaces the text's fill with its own.
- Using it on an element with a background of the same colour as the text: the highlight is not visible.
