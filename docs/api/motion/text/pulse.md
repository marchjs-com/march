`pulse(el, options?)` makes the characters swell and shrink one after another, so a wave of growth runs through the
text again and again. It is a loop: the text stays visible and only changes size.

## When to use

- A live indicator, a "recording" label, a call-to-action that should keep a little life: **pulse**.
- A ripple that moves up and down: **wave**. A hop: **bounce**. A glow without size change: **glow**.
- A one-time emphasis: **pop**.

## How it works

The text is split into characters. Each animates `transform` between `scale(1)` and `scale(1.25)` with
`direction: "alternate"` (it grows, then shrinks, instead of jumping back), `iterations: Infinity`, easing `"in-out"`,
600 ms per direction and an 80 ms stagger, so neighbouring characters are slightly out of phase and the swell
travels along the line. Only transform changes, so it is cheap. Because it never finishes by itself, the split
stays until you call `stop()`, which puts the plain text back.

Options are the shared `TextOptions`: pass `by: "word"` to pulse whole words, `stagger: 0` to pulse everything
together, `from: "center"` to spread from the middle, or a finite `iterations` to stop on its own. Loops pause off
screen and with "pause all"; with reduced motion they stay still (unless `essential: true`). It returns a
`TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`).

## Example

```ts
import { pulse } from "march/motion/text";

const live = document.querySelector<HTMLElement>(".live-badge")!;

// Words pulse together, three times, then the text is restored
pulse(live, { by: "word", stagger: 0, iterations: 3 });
```

## Common mistakes

- Using `iterations: 3` and expecting three full "grow and shrink" cycles: with `alternate`, one iteration is one
  direction, so 3 gives grow, shrink, grow. Use an even number to end at the normal size.
- Leaving it running on many elements at once: every loop costs a little per frame. Stop what is not visible.
