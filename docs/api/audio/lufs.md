`lufs(power)` converts a power value into LUFS, the unit of perceived loudness. "Power" here is the sum, over the
channels, of the mean square of the K-weighted samples (see `kWeighting`). It is the last step of every loudness
reading and the function to call when you measure samples yourself. In app code you normally read `loudness(source)`
and never need it.

## When to use

- You K-weighted a block of samples yourself (offline file, worklet) and want the number in LUFS.
- You turn your own averaged powers (a custom gating, a custom window) into LUFS.
- You want live readings of a source: use `loudness`.

## How it works

It applies the BS.1770 formula `-0.691 + 10 * log10(power)`. The `-0.691` offset makes a 997 Hz full-scale reference
come out right. The result is never lower than `LUFS_FLOOR` (-70), and a `power` of 0 (or less, or NaN) returns
`LUFS_FLOOR` rather than minus infinity, so you can always draw the value. Give it the **sum** of the channels' mean
squares (left + right for stereo), not their average.

## Parameters

- `power` — the sum of the channels' mean squares after K-weighting (a non-negative number).

## Returns

Loudness in LUFS, between -70 and a small positive number. A full-scale 1 kHz sine in both channels reads about 0.

## Example

```ts
import { lufs } from "march/audio";

lufs(0.5);    // about -3.7
lufs(0);      // -70 (the floor, not -Infinity)

// stereo: add the two channels' K-weighted mean squares
const left = 0.02, right = 0.018;
const level = lufs(left + right);
```

## Common mistakes

- Passing an average of the channels instead of their sum: the result is about 3 LU too quiet for equal channels.
- Passing amplitude or decibels: it expects a squared (power) quantity.
- Skipping `kWeighting` first: the number is then plain RMS power, not LUFS.
