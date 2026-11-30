`perspective(el, options?)` brings text forward out of the depth: each word starts far away, tipped back and
transparent, and swings up to its normal place. It suits calm, cinematic titles.

## When to use

- A title or a short sentence that should "arrive" with some depth: **perspective**.
- Other 3D entrances: **flip** (characters fold down), **tilt** (words turn in from the side), **swing**, **spin**.
- A flat entrance without 3D: **rise**, **fade**.

## How it works

The text is split into words (`by: "word"` is this effect's default; joining scripts always use words). Every word
animates from `perspective(500px) translateZ(-400px) rotateX(50deg)` with `opacity: 0` to
`perspective(500px) translateZ(0px) rotateX(0deg)` with `opacity: 1`. Defaults: 900 ms, easing `"expo"`, 90 ms
stagger between words. Only transform and opacity move, so it runs on the compositor. When it ends the plain text
returns (`keep` is false); `{ out: true }` plays it backwards and the words stay hidden until `stop()`.

Pass the shared `TextOptions` (`by`, `duration`, `stagger`, `easing`, `delay`, `from`, `out`, `iterations`, `keep`,
`essential`). It returns a `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`). With reduced
motion it jumps to the end state.

## Example

```ts
import { perspective } from "march/motion/text";

const title = document.querySelector<HTMLElement>(".hero-title")!;

// Longer and starting from the last word
perspective(title, { duration: 1200, from: "end" });
```

## Common mistakes

- Using `by: "char"` on long text: each character gets its own vanishing point, which looks busy. Keep words.
- Putting `overflow: hidden` on a tight parent: the words travel through depth and may be clipped while they move.
- Expecting the 3D to follow the mouse. This is a one-time entrance; for pointer reaction see `magnetic` and `repel`.
