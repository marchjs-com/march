`normalize(frames)` converts keyframes, in either of the two shapes `animate` accepts, into one plain track per animated
property: the offsets (positions between 0 and 1), the values and the easings for that property. This is the first step
the engine takes with every animation; after it the tracks are compiled into typed arrays (or handed to the browser's
Web Animations API).

It is an internal building block exported for people who write their own driver, tool or animation inspector. In app
code you pass keyframes to `animate()` or `timeline().add()` and never call it.

## When to use

- You are building something that reads the same keyframes as `animate` (a keyframe editor, a debug panel): **normalize**.
- Anything that animates: **animate**, **timeline**, **animateValue**.

## How it works

Two input shapes are understood:

- An array of frames: `[{ opacity: 0 }, { opacity: 1, offset: 0.8 }]`. Frames without `offset` are spread evenly (a
  frame between two with offsets gets the middle of the gap).
- A property-indexed object: `{ opacity: [0, 1], transform: ["none", "scale(2)"] }`. A property with one value (not an
  array) has just that value; a list is spread evenly, or placed at `offset` if you give an array of them.

The keys `offset`, `easing` and `composite` are not properties. A frame's `easing` is stored with that frame's values
and is used from that frame to the next one. In the property-indexed form `easing` may be one value or an array.

If a property does not start at offset 0, a start entry is added with value `null` ("take the current value"); the same
for a missing end at offset 1. `null` is replaced later, when the track is compiled, by what the target currently has.
A typed array in the property-indexed form counts as one value (a vector), while a normal array means a list of
keyframe values.

## Parameters

- `frames` - an array of frame objects, or an object of property to value or list of values.

## Returns

An array of `{ prop, offsets, values, eases }`, one per property. The three arrays have the same length.

## Example

```ts
import { normalize } from "march/motion";

const tracks = normalize([
  { opacity: 0, transform: "translateY(20px)" },
  { opacity: 1, offset: 0.6 },
  { transform: "none" },
]);
// opacity:   offsets [0, 0.6, 1], values [0, 1, null]  (the end value is filled in later)
// transform: offsets [0, 1],      values ["translateY(20px)", "none"]
console.log(tracks.map((t) => `${t.prop}: ${t.offsets.join(", ")}`));
```

## Common mistakes

- Putting `offset` or `easing` inside the property-indexed object as if they were properties of the element: they
  control the timing of the keyframes.
- Expecting the `null` values to be resolved: they are filled in from the target when an effect compiles its tracks.
- Calling it in app code to prepare keyframes for `animate`: `animate` already does this.
