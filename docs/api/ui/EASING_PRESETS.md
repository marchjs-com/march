`EASING_PRESETS` is the read-only list of named cubic-bezier curves that March's motion engine registers, as
`{ name, value: [x1, y1, x2, y2] }` objects. **EasingCurveEditor** shows them as its preset buttons by default, and
`parseBezier` accepts their names. Use the list when you build your own picker of easings, when you want the numbers
of an engine curve, or as the base of your own preset list.

## What it contains

| name | value | character |
|---|---|---|
| `linear` | `[0, 0, 1, 1]` | constant speed |
| `ease` | `[0.25, 0.1, 0.25, 1]` | the CSS default |
| `in` | `[0.32, 0, 0.67, 0]` | starts slow, ends fast (things leaving) |
| `out` | `[0.33, 1, 0.68, 1]` | starts fast, settles (things arriving; the engine's default) |
| `in-out` | `[0.65, 0, 0.35, 1]` | slow at both ends (moving between two places) |
| `expo` | `[0.16, 1, 0.3, 1]` | a very fast start and a long, soft landing |
| `easeOutQuart` | `[0.25, 1, 0.5, 1]` | between `out` and `expo` |
| `back` | `[0.34, 1.56, 0.64, 1]` | overshoots past the end and comes back (playful pops) |

Each entry is an `EasingPreset`: `name` (the engine name, usable as `easing: "out"` in `animate()`), an optional
`label` (shown on the preset button instead of the name; none of the built-ins has one) and `value`.

## Example

```tsx
import { EasingCurveEditor, EASING_PRESETS, type EasingPreset } from "march/ui";

// the engine's curves plus two of the product's own, with readable labels
const presets: EasingPreset[] = [
  ...EASING_PRESETS.filter((p) => p.name !== "easeOutQuart"),
  { name: "brand-snap", label: "Snap", value: [0.2, 0.9, 0.1, 1] },
  { name: "brand-drift", label: "Drift", value: [0.45, 0, 0.2, 1] },
];

function CurvePicker() {
  let $ease = "out";
  return <EasingCurveEditor bind:value={$ease} presets={presets} preview="scale" />;
}
```

## Common mistakes

- Mutating the array or an entry's `value`: it is shared by every editor on the page. Spread it into a new array, as
  above; `parseBezier(name)` already returns a fresh copy of the numbers.
- Assuming a custom entry becomes an engine name: adding `{ name: "brand-snap", … }` to your preset list only makes a
  button. To use the name in `animate()`, register it with `defineEasing("brand-snap", bezierCss(value))` from `march/motion`.
- Expecting every engine easing here: springs, `bounce`, `elastic` and `steps` are not cubic-bezier curves and are not
  in the list.
