`trackIn(el, options?)` shows each line of text by pulling wide letter spacing together while a blur clears: the line
starts spread out and hazy, then contracts into sharp, normally spaced text. It gives headlines a calm, cinematic
reveal.

## When to use

- A title or tagline that should "come into focus": **trackIn**.
- Words (not lines) coming into focus: `blurIn`.
- A cheap entrance for long text: `fade`. `trackIn` animates `letter-spacing` and `filter`, which are not on the
  compositor, so keep it to short texts.

## How it works

The text is split into **lines** (`by: "line"`). Lines are found by measuring where the words wrap, so the result
follows the element's current width. Each line animates `letter-spacing` from `1em` to `0em`, `filter` from `blur(8px)`
to `blur(0px)` and `opacity` from 0 to 1.

Defaults: `duration` 900 ms, `easing` `"expo"`, `stagger` 160 ms between lines. All `TextOptions` apply (`delay`,
`from`, `out`, `iterations`, `keep`, `essential`, `easing`…). Because letter spacing changes the width of a line, a
line can grow past its box while it plays; the parts do not wrap (`white-space: nowrap`).

- The real text stays available to readers through a hidden copy; the animated parts are `aria-hidden`.
- Entrances put the plain text back at the end. `out: true` plays it as an exit and keeps the lines hidden until
  `stop()`.
- With reduced motion it jumps to the end state.

## Returns

A `TextAnimation` with `playback`, `split`, `finished`, `replay()` and `stop()`.

## Example

```tsx
import { trackIn } from "march/motion/text";

function Tagline() {
  let line!: HTMLElement;

  const play = () => trackIn(line, { duration: 1200, delay: 200 });

  return (
    <section>
      <p bind:this={line} class="tagline">Software that stays out of the way</p>
      <button on:click={play}>Replay</button>
    </section>
  );
}
```

## Common mistakes

- Using it inside a very narrow, `overflow: hidden` box: the widened letter spacing is clipped at the start.
- Applying it to a long paragraph: every line is blurred at once; use `fade` or `rise` with `by: "word"` instead.
- Resizing the window while it plays: the lines were measured at the start and are not regrouped.
