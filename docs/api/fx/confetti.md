`confetti(options?)` throws a burst of small coloured paper rectangles into the air from a point, lets them fall with
gravity and fade out, and then removes its own canvas. It is the "well done" moment after a purchase, a finished
onboarding or a completed goal.

## When to use

- A short celebration triggered by an event (payment succeeded, goal reached): **confetti**.
- A permanent decorative background: `Particles` or `Aurora`.
- Something that must be announced to everyone, including screen-reader users: confetti is visual only, so also show a
  message or a toast.

## How it works

`confetti` is a plain function, not a component: call it from an event handler or after an `await`. It creates a
full-screen `<canvas class="m-fx-confetti" aria-hidden="true">` inside an overlay layer (`position: fixed` over the page, with
`pointer-events: none` so clicks pass through), draws `count` pieces and animates them on
the motion engine's frame clock. Each piece starts at the origin with a random speed (6 to 14 px per frame) in a random
direction inside a fan pointing up (`spread` degrees to each side of straight up), then gravity pulls it down, friction
slows its sideways motion and it fades during its 240 frames of life. When all pieces have left the screen or expired,
the canvas and layer are removed and the returned promise resolves.

- It returns `Promise<void>`: `await confetti()` to run something after the animation.
- With reduced motion, or without a DOM, it does nothing and the promise resolves at once.
- The canvas is sized to the window when called; resizing the window during the burst does not rescale it.

## Options

One object, all optional:

- `x`, `y` (px, default the window centre): the burst origin in viewport coordinates. Take them from a click:
  `confetti({ x: e.clientX, y: e.clientY })`.
- `count` (default `120`): number of pieces.
- `colors` (default six brand colours): an array of CSS colour strings; each piece picks one at random. Use real colours;
  `var()` is not resolved on a canvas.
- `spread` (default `70`): half-angle of the fan in degrees. `70` is a wide fountain, `20` a narrow jet, `180` goes in
  every direction.

## Example

```tsx
import { confetti } from "march/fx";
import { Button } from "march/ui";

function Checkout(props: { pay: () => Promise<void> }) {
  let $done = false;

  const pay = async (e: MouseEvent) => {
    await props.pay();
    $done = true;
    // Burst from the button the person just clicked
    await confetti({ x: e.clientX, y: e.clientY, count: 160, spread: 55 });
  };

  return (
    <div>
      <Button variant="primary" on:click={pay}>Pay now</Button>
      <If when={$done}><p role="status">Payment received. Thank you!</p></If>
    </div>
  );
}
```

## Common mistakes

- Using CSS variables in `colors`: pass concrete colours (`"#22d3ee"`).
- Calling it in a loop or on every render: each call creates a new canvas; trigger it once per event.
- Relying on it as the only success signal: it is skipped with reduced motion and invisible to screen readers.
