`Track` is the engine's internal "one property over time" object. When you write keyframes for `animate()` or
`timeline()`, the engine reads each animated property (`opacity`, `transform`, a colour, a canvas field, a WebGL uniform)
and compiles its values into one `Track`: a small set of preallocated number arrays that can be sampled at any progress
without creating objects or strings. You normally never create one; it is exported for people who write their own
animation drivers (a new kind of target) or who need to read exactly what the engine computes.

## When to use

- Animating anything in app code: use `animate()`, `timeline()`, `animateValue()` or `track()` (lowercase), not `Track`.
- A new driver (a target the engine cannot animate yet, such as a custom renderer): `defineDriver` receives tracks from
  the engine, and you read `track.out`, `track.num()`, `track.text()` or `track.rgba()` to write the values.
- Tests or tools that must check keyframe interpolation: build tracks with `normalize(frames)` and sample them.

## How it works

`normalize(frames)` turns keyframes (an array of frames, or property-indexed `{ opacity: [0, 1] }`) into one raw track per
property, with the offsets filled in the way CSS does it (first 0, last 1, the rest spread evenly). `new Track(raw, current)`
then compiles it. `current` supplies the value to use for a keyframe that left the property out (the element's current
value).

The constructor looks at the first value and chooses a kind (the `kind` field):

- `0` numbers: a plain number (`scalar`), a vector such as `[x, y, z]` (`vector`), or a string with numbers in it such as
  `"translate(0px, 10%) rotate(0deg)"`. For strings, the text around the numbers must be identical in every keyframe;
  only the numbers are interpolated.
- `1` colours: any CSS colour. Interpolation happens in the OKLab colour space (premultiplied), which avoids muddy
  midpoints; `n` is 4 (L, a, b, alpha).
- `2` discrete: everything else (`"auto"`, `"block"`, strings with different shapes). The value switches halfway between
  two keyframes.

`sample(p)` takes progress `p` (0..1; easings such as springs may overshoot, and the end segments extrapolate), finds
the segment, applies that keyframe's easing and writes the result into `out` (a `Float64Array` of length `n`). Nothing is
allocated per frame for JavaScript targets. Then a driver reads the value in the form it needs:

- `num()` - the first number (a plain number property).
- `text()` - a CSS string: numbers re-inserted into their text, colours as `oklab(...)`, discrete values as chosen.
- `rgba(dest, offset)` - a colour as sRGB 0..1 plus alpha, for WebGL uniforms.
- `out` - the raw numbers (vectors).

## Fields

`prop` (the property name), `kind` (0, 1 or 2), `n` (numbers per value), `out` (the current sampled numbers), `scalar`
and `vector` (what the original value was).

## Example

```ts
import { normalize, Track } from "march/motion";

// Compile the keyframes of a 3-step opacity animation and read it at 25% and 75%.
const [raw] = normalize({ opacity: [0, 1, 0.5] });
const t = new Track(raw!, () => 1);

t.sample(0.25);
console.log(t.num()); // 0.5, halfway between the first two values

t.sample(0.75);
console.log(t.text()); // "0.75", halfway between 1 and 0.5
```

## Common mistakes

- Creating tracks in app code to animate something: the engine does it for you inside `animate()`.
- Keeping a track and expecting `out` to stay put: it is overwritten by every `sample()`.
- Keyframes whose strings have a different shape (`"10px"` against `"2em"`, or `translate(0px)` against
  `translateX(10px)`) become discrete and switch halfway instead of gliding. Keep the text around the numbers identical.
