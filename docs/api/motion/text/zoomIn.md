`zoomIn(el, options?)` makes every character shrink into place from three times its size while it fades in, so the text
seems to land on the page from close to the viewer. Good for short, bold headings.

## When to use

- A punchy title where each letter should "land": **zoomIn**.
- Letters appearing with a small overshoot: `pop`. Letters rising from below: `rise`.
- A plain fade that costs nothing: `fade`.

## How it works

The text is split into characters (graphemes). Each animates `transform` from `scale(3)` to `scale(1)` and `opacity`
from 0 to 1, so it runs on the compositor. Each character scales around its own centre, which means neighbours overlap
for a moment at the start: that is the look.

- Defaults: `duration` 600 ms per character, `easing` `"expo"` (fast start, soft landing), `stagger` 30 ms between
  characters, so a 20-letter title takes about 1.2 s in all.
- Options: `by` (`"word"` zooms whole words), `from` (`"center"` lands from the middle outwards), `delay`, `out`,
  `iterations`, `keep`, `essential`.
- At the end the plain text is restored (`keep: false`). `out: true` plays it as an exit: characters grow to 3x and
  fade away, staying hidden until `stop()`.
- Screen readers read the real text from a hidden copy; the animated characters are `aria-hidden`.
- With reduced motion it jumps to the end state.

## Returns

A `TextAnimation` with `playback`, `split`, `finished`, `replay()` and `stop()`.

## Example

```tsx
import { zoomIn } from "march/motion/text";

function Launch() {
  let title!: HTMLElement;

  // Replay the entrance on every click; the previous run is stopped automatically
  const replay = () => zoomIn(title, { from: "center", stagger: 40 });

  return (
    <section>
      <h1 bind:this={title}>Launch in 3, 2, 1</h1>
      <button on:click={replay}>Replay</button>
    </section>
  );
}
```

## Common mistakes

- Zooming a long paragraph: three-times characters overlap into a smear; use it on titles.
- Changing the text through a signal while the animation plays: call `stop()` first, then update the text.
- Placing it in a container with `overflow: hidden` and tight padding: the large starting size is clipped at the edges.
