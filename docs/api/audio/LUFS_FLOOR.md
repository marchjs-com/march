`LUFS_FLOOR` is the number -70: the quietest loudness March reports, in LUFS. It is the "absolute gate" of ITU-R BS.1770
(anything quieter is treated as silence and ignored when averaging) and the value every `loudness()` signal shows when
there is nothing to hear. Use it to compare against or to clamp a value, instead of writing -70 yourself.

## When to use

- You test "is it silent?": `lu.momentary() <= LUFS_FLOOR`.
- You draw a loudness scale or a graph and need its lower end: -70 is where every reading bottoms out.
- You build your own gating on top of `lufs()`; blocks at or below this value must not count.

## How it works

It is a plain constant (`-70`), not a signal. `lufs(power)` never returns less than it, `loudness().momentary`,
`shortTerm` and `integrated` start at it and return to it in silence, and `integrated()` ignores blocks that do not rise
above it. Because values are clamped there, you never see `-Infinity` or `NaN` from these functions.

## Example

```ts
import { audioSource, loudness, LUFS_FLOOR } from "march/audio";

const lu = loudness(audioSource("demo"));

// map -70..0 LUFS onto a 0..100 % bar
const percent = () => Math.max(0, Math.min(100, (1 - lu.momentary() / LUFS_FLOOR) * 100));
// is anything playing?
const silent = () => lu.momentary() <= LUFS_FLOOR;
```

## Common mistakes

- Testing `=== LUFS_FLOOR` for a value you computed with your own maths: only values from `lufs()` and `loudness()` are
  clamped to it; use `<=` to be safe.
- Treating it as a true noise floor of a microphone: it is a measurement convention, real rooms are louder.
