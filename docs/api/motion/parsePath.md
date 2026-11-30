`parsePath(d)` reads the `d` attribute of an SVG path (`"M10 10 L50 10 C ..."`) and gives you a list of its commands,
each with its numbers: `{ c: "L", v: [50, 10] }`. It is the first step of every path helper in the motion module
(`pathLength`, `pathSampler`, `morphPath`, `followPath`), and it works as plain code: no DOM, no SVG element needed, so it
is also usable in a worker, in a test or on the server.

It is an internal building block exported for tools. For lengths, points along a path and morphing use the higher-level
functions below.

## When to use

- You are writing a path tool (an editor, a converter, a custom animation) and need the commands as data: **parsePath**.
- The length of a path: **pathLength**. A point and angle along it: **pathSampler**. Moving an element along it:
  `followPath`. Morphing one path into another: `morphPath`.

## How it works

A path string is a run of letters (commands) each followed by numbers. The function splits it with a tolerant regular
expression: letters `M L H V C S Q T A Z` in upper case (absolute) or lower case (relative), and the numbers after them
(`-5`, `.5`, `1e3`; separated by spaces or commas). Each command takes a fixed amount of numbers (M, L, T: 2; H, V: 1; C: 6;
S, Q: 4; A: 7; Z: none). When a command has more numbers than it needs, it repeats, as the SVG format allows: `L 1 2 3 4`
becomes two `L` segments. The extra pairs after an `M` become `L` (and after `m` become `l`), as SVG defines.

Nothing else is converted: relative commands stay relative (`c: "l"`) and you do the maths, and curves stay curves
(`flatten` turns them into points). Unknown text is ignored, and no validation is done.

## Parameters

- `d` - the path data string.

## Returns

An array of `{ c: string, v: number[] }`: the command letter (case kept) and its numbers. `Z` has an empty `v`.

## Example

```ts
import { parsePath } from "march/motion";

const segs = parsePath("M0 0 L10 0 20 10 z");
// [
//   { c: "M", v: [0, 0] },
//   { c: "L", v: [10, 0] },
//   { c: "L", v: [20, 10] },   // the implicit repeat is now explicit
//   { c: "z", v: [] },
// ]

// do two paths have the same shape structure (so they can be morphed number by number)?
const a = parsePath("M0 0 L10 10 L0 10 Z");
const b = parsePath("M5 5 L20 20 L5 20 Z");
const same = a.length === b.length && a.every((s, i) => s.c === b[i]!.c && s.v.length === b[i]!.v.length);
```

## Common mistakes

- Expecting absolute coordinates: relative commands are returned as written. Track the current point yourself or use
  `flatten` / `pathSampler`, which resolve them.
- Arc flags written without separators (`a1 1 0 011 1`, a compact style some tools produce): the flags are read as part
  of the next number. Put a space or comma between the numbers.
- Treating the result as validated: malformed text produces fewer or odd segments, not an error.
