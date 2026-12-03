# CurveEditor

Tone curves the way photo editors draw them: one master RGB curve and one per channel. The value is exactly the
params of march/image's `curves` op (`{ rgb, r, g, b }`, each a list of `[input, output]` points in 0–1), and the line
drawn is the op's own monotone spline (`curveTable`), so the curve you see is the curve applied. Press the plot to add
a point and drag it, double-click a point to remove it; the two end points stay (move them for black and white
points). A histogram can sit behind the curve; the other channels' changed curves show faintly. Reset, a channel
switch or a new value from outside glide the curve on the motion engine.

```tsx
<CurveEditor bind:value={$curves} bind:channel={$channel} histogram={hist} onCommit={(v) => doc.set("curves", v)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `CurvesParams` | all straight | `{ rgb, r, g, b: [x, y][] }`, 0–1 display values |
| `channel` / `bind:channel` | `"rgb" \| "r" \| "g" \| "b"` | `"rgb"` | the curve being edited |
| `channels` | boolean / channel list | `true` | the channel picker (Segmented), or only the listed channels |
| `histogram` | `Histogram` or `Uint32Array` | — | behind the curve; a Histogram gives each channel its own (luminance for RGB) |
| `grid` | boolean or number | `true` | quarters, off, or that many divisions |
| `ghosts` | boolean | `true` | the other channels' changed curves, faint |
| `readout` | boolean | `true` | "In 128 · Out 140" of the active point |
| `reset` | boolean | `true` | the reset button (straightens the current channel) |
| `onChange` | `(v) => void` | — | every change (while dragging too) |
| `onCommit` | `(v) => void` | — | an edit ended (release, key, add, remove, reset): render at full size then |
| `motion` | boolean | `true` | the glide; reduced motion is respected |
| `labels` | `{ editor, channel, rgb, r, g, b, curve, point, pointValue, readout, reset, hint }` | — | own texts |
| `readonly`, `disabled`, `aria-label`, `class` | | | |

```tsx
<CurveEditor value={curves} channels={["rgb"]} grid={8} readout={false} labels={{ reset: "Straighten" }} />
```

Helpers: `curvePoints(value, channel)`, `identityCurve()`, `identityCurves()`, `CURVE_CHANNELS`.

## Accessibility

The editor is a labelled group; the plot names its channel and describes its keys. Each point is a slider (value text
"input 128 → output 140" on the 0–255 scale) with one Tab stop for all of them: arrows move the point one level (Shift
×10, Page Up / Down ×10), `[` `]` go to the previous / next point, Home / End to the ends, `+` adds a point after it,
Delete removes it. The plot reads left → right (dark → light) in every writing direction.

## Composed of

Segmented (channel picker), IconButton (reset); the drag behavior's `track` for pointer edits and `arrowStep` for keys;
`animateValue` (motion engine) for the glide; `curveTable` from march/image for the drawn curve.
