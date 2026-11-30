`heatLevel(value, max, levels?)` decides which colour step a value gets in a `Heatmap`. It returns a whole number from 0
(empty) up to `levels - 1` (the strongest colour). `Heatmap` calls it for every cell and turns the number into the CSS
class `m-heat-0` … `m-heat-4`. You use it yourself when you colour something else the same way as the heatmap: a legend
you draw by hand, a table cell, a calendar made of HTML.

## Parameters

- `value` — the number to place. `null`, `undefined`, `0`, negative numbers and `NaN` all give level 0.
- `max` — the value of the strongest level. If it is 0, negative or `NaN`, every value gives level 0.
- `levels` — how many steps there are, level 0 included (default `5`, so levels 0–4).

## Returns

An integer:

- `0` — no value, or a value that is not above 0.
- `1 … levels - 1` — `ceil(value / max × (levels - 1))`, clamped into that range. So any positive value is at least
  level 1 (never "empty"), and a value of `max` or more is the top level.

With the defaults and `max = 100`: 1 → 1, 25 → 1, 26 → 2, 50 → 2, 75 → 3, 76 → 4, 100 → 4, 400 → 4.

## Example

```ts
import { heatLevel } from "march/charts";

const counts = [0, 3, 9, 14, 40];
const max = Math.max(...counts);

// Colour a hand-made strip with the same steps as the Heatmap
const classes = counts.map((n) => `m-heat-${heatLevel(n, max)}`);
// ["m-heat-0", "m-heat-1", "m-heat-1", "m-heat-2", "m-heat-4"]

// Three steps only: empty, medium, strong
heatLevel(7, 10, 3); // 2
```

## Common mistakes

- Expecting level 0 for small values: only values at or below 0 (and missing ones) are level 0.
- Passing the `levels` of a legend with more than 5 steps: the theme only has styles `m-heat-0` to `m-heat-4`.
