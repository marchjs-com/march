`rise(el, options?)` brings the text in by lifting each character up from below its own line while it fades in. It is
the classic "headline arrives" entrance: calm, readable and cheap, because it only moves transforms and opacity.

## When to use

- A hero heading, a section title or a number that should appear when the page or a card shows up: **rise**.
- The same motion from the top: **drop**. From the side: **slideIn**. With an overshoot: **pop**.
- Characters that alternately come from below and above: **splitReveal**.
- Text that must be typed or counted rather than moved: use the content effects (`typewriter`, `counter`).

## How it works

`rise` splits the element's text into characters with `splitText` (accessible: screen readers keep reading the real
sentence), then plays one timeline on the motion engine. Every character animates `transform: translateY(100%)` to
`translateY(0%)` and `opacity` 0 to 1, with defaults of 600 ms, the `"expo"` easing and a 30 ms stagger between
characters. When it ends, the plain text is put back (`keep` is false for entrances). With `{ out: true }` it plays
backwards as an exit and the characters stay hidden until you call `stop()`.

All text effects share `TextOptions`: `by` (`"char"`, `"word"`, `"line"`), `duration`, `stagger`, `easing`, `delay`,
`from` (where the stagger starts: `"start"`, `"end"`, `"center"`, `"edges"`, `"random"`), `out`, `iterations`, `keep`
and `essential`. With reduced motion the text jumps straight to its final state. It returns a `TextAnimation`:
`playback`, `split`, `finished` (a promise), `replay()` and `stop()`. Calling another text effect on the same element
stops the running one first.

## Example

```ts
import { rise } from "march/motion/text";

const title = document.querySelector<HTMLElement>("h1")!;

// Play once, then wait for the end
const a = rise(title, { stagger: 20, delay: 200 });
await a.finished;

// Play it again later, or as an exit
a.replay();
rise(title, { out: true }); // characters sink back down and stay hidden
```

## Common mistakes

- Expecting the characters to be clipped. The parts are inline-blocks without a mask, so while they travel they may
  overlap a neighbour above. Use `maskReveal` when the text must appear from behind a mask.
- Calling it on an element whose text is still changing: the text is read once, when the effect starts.
- Forgetting `stop()` after `{ out: true }`: the characters stay hidden until you stop it or play another effect.
