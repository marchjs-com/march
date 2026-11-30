`repel(el, options?)` makes the characters of a text dodge the mouse pointer: when the pointer comes near, letters
slide away from it and ease back when it leaves. It is an interactive, never-ending effect, and the opposite of
`magnetic`, where the letters lean toward the pointer.

## When to use

- A playful hero heading, a landing page toy or a 404 message that reacts to the cursor: **repel**.
- Letters that are pulled toward the pointer: **magnetic**.
- Motion that does not depend on the pointer: use a loop (`wave`, `pulse`) or an entrance.

## How it works

The text is split into characters (default `by: "char"`) and `repel` listens for `pointermove` on the window. On every
frame (on the motion engine's clock, so global speed and "pause all" apply) each character measures its distance to
the pointer. Inside `radius` it moves away, up to `strength` pixels, stronger the closer the pointer is; outside, it
returns to rest. The movement eases (about 90 ms), written as `transform: translate(x, y)` on each part. When the
pointer leaves the document and everything has settled, the frame callback switches itself off, so an idle page pays
nothing. With reduced motion pointer moves are ignored unless `essential: true`.

Options: `radius` (default 120, the pointer's reach in px) and `strength` (default 14, the largest move in px), plus
the shared `TextOptions` such as `by: "word"`. The effect keeps its split (`keep` is true) until you call `stop()`,
which removes the listeners and puts the plain text back. It returns a `TextAnimation`.

## Example

```ts
import { repel } from "march/motion/text";

const hero = document.querySelector<HTMLElement>(".hero-title")!;

// Wider reach and a bigger push
const a = repel(hero, { radius: 180, strength: 24 });

// Call a.stop() to remove the listeners when the section goes away
```

## Common mistakes

- Forgetting `stop()` when you remove the element: the window listener stays until stopped.
- Using it on a touch-only page: there is no hovering pointer, so nothing moves.
- Setting your own `transform` on the characters: `repel` rewrites it on every frame.
- Using it on long paragraphs: it measures every part each frame while the pointer moves. Keep it to headings.
