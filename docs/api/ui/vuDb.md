`vuDb(level, reference?)` converts a linear audio level (an amplitude from 0 to 1, as march/audio sources and
`StereoVu`'s `value` give it) into decibels on a VU scale, where the `reference` level reads exactly 0 VU. It is the
formula StereoVu uses to place its needles and decide when a peak light turns on; it is exported so you can label,
log or compare levels on the same scale, for example to show "-3.2 dB" next to a meter or to warn before clipping.

## Parameters

- `level` — the linear level, 0–1 (1 is digital full scale). Values above 1 give positive dB beyond full scale.
- `reference` — the level that should read 0 VU. Default `0.5` (−6 dBFS). Common studio line-up: `0.126` (−18 dBFS).

## Returns

`20 · log10(level / reference)` in dB. Above the reference the result is positive, below it negative. A level of `0`
(or below) returns `-Infinity`: silence has no finite dB value, so check for it before formatting.

| `level` | `reference` 0.5 | `reference` 0.126 |
|---|---|---|
| 1 | +6.0 | +18.0 |
| 0.5 | 0 | +12.0 |
| 0.126 | −12.0 | 0 |
| 0.05 | −20.0 | −8.0 |
| 0 | −∞ | −∞ |

## Example

```tsx
import { vuDb, StereoVu } from "march/ui";

function MeterWithReadout(props: { left: () => number; right: () => number }) {
  // show the louder channel as text, with silence spelled out
  const label = () => {
    const db = vuDb(Math.max(props.left(), props.right()), 0.126);
    return db === -Infinity ? "silence" : `${db.toFixed(1)} VU`;
  };
  return <div>
    <StereoVu value={() => [props.left(), props.right()]} reference={0.126} />
    <output>{label()}</output>
  </div>;
}
```

## Common mistakes

- Formatting the result directly: `(-Infinity).toFixed(1)` is the string "-Infinity". Handle silence first.
- Using a different `reference` here than on the StereoVu: the numbers then disagree with the needles.
- Feeding it dBFS or LUFS values: it expects a linear 0–1 level. LUFS readings come from march/audio's `loudness()`.
