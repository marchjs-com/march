`neon(el, options?)` turns the text into a flickering neon sign: each word glows with a soft halo, then briefly drops
out, stutters back on, and repeats forever. It is a loop, not an entrance: the text is already visible when it starts.

## When to use

- A bar, arcade or "open now" sign, a dramatic hero word, a dark-background accent: **neon**.
- A steady halo that pulses smoothly: **glow**. A swell and shrink: **pulse**. A moving highlight: **shimmer**.
- A one-time arrival: use an entrance (`fade`, `rise`) instead.

## How it works

The text is split into words (default `by: "word"`). Each word loops an 8-keyframe pattern over 3000 ms with `linear`
timing and hard `steps(1, end)` jumps between the frames: on (opacity 1 with `text-shadow: 0 0 4px currentColor,
0 0 14px currentColor`), off (opacity 0.35, no shadow) at 8%, on again at 10%, off at 50%, a quick on/off/on at
53-58%, and on until the end. The glow uses `currentColor`, so it takes the element's text colour: set a bright
`color` (cyan, magenta, lime) for a convincing sign. The 400 ms stagger makes the words flicker out of sync.

`iterations` defaults to `Infinity`, so it runs until you call `stop()` (the plain text returns) or give a finite
`iterations`. Loops pause while off screen and with "pause all"; with reduced motion they stay still. Options are the
shared `TextOptions`; it returns a `TextAnimation`.

## Example

```ts
import { neon } from "march/motion/text";

const sign = document.querySelector<HTMLElement>(".open-sign")!;
sign.style.color = "#22d3ee";

const a = neon(sign, { stagger: 250 });
// Later, e.g. when the section is removed
a.stop();
```

## Common mistakes

- Using it on dark-grey text on a white page: the glow is `currentColor`, so it is hardly visible. It needs a bright
  colour on a dark background.
- Forgetting `stop()` when you remove the element: the loop keeps ticking until stopped.
- Using it on long paragraphs: flickering text is hard to read and can trouble people sensitive to flashing.
