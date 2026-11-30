`revealFrames(effect, distance, isRtl)` returns the start and end state of one of Reveal's ready effects as plain objects
of animation properties. `Reveal` and `revealOnScroll` call it to turn `effect: "up"` into real keyframes. It is exported
for people who want a ready effect as a starting point for their own `{ from, to }`, or who animate something other than
a Reveal target.

## When to use

- You pass your own effect to Reveal and want to tweak a built-in one: take `revealFrames(...)` and change a value.
- You animate an element with the motion engine and want the same look as Reveal.
- In ordinary app code you do not call it: write `effect="up"` on `Reveal` instead.

## Parameters

- `effect` — `"fade"`, `"up"`, `"down"`, `"start"`, `"end"`, `"scale"`, `"blur"` or `"flip"`. An unknown name falls
  back to `"up"`.
- `distance` — travel in px for up / down / start / end (Reveal's default is 28); ignored by the others.
- `isRtl` — `true` mirrors `start` and `end` so "start" always means the inline start.

## Returns

`{ from, to }`, each a record of CSS-like properties: `opacity` always, plus `transform` (translate, scale or a
perspective rotation) and for `blur` also `filter`. `from` is the hidden state, `to` the resting state
(`opacity: 1`, identity transform, `blur(0px)`).

## Example

```tsx
import { Reveal, revealFrames } from "march/landing";

// start from the built-in "up" but travel twice as far and begin slightly rotated
const base = revealFrames("up", 56, false);
const effect = {
  from: { ...base.from, transform: `${base.from.transform} rotate(2deg)` },
  to: { ...base.to, transform: `${base.to.transform} rotate(0deg)` },
};

function Teaser() {
  return <Reveal effect={effect} stagger={100}><h2>Big news</h2><p>Details below.</p></Reveal>;
}
```

## Common mistakes

- Passing `isRtl` from your own guess: Reveal reads the element's direction itself; only pass it when you build frames
  for a known RTL context.
- Mixing the result with another `transform` by overwriting it: join the strings, as above.
