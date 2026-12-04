# LevelIndicator

A horizon line over a viewfinder that turns with the camera's roll. Within `tolerance` it snaps straight, takes the
accent colour and glows once; an optional dot shows the pitch. `source="device"` reads the device's motion sensors
itself (`deviceTilt()` from `march/capture`): a button starts them, and a page or browser that does not allow them
shows a readable message instead.

```tsx
<LevelIndicator roll={$tilt.roll} />
<LevelIndicator source="device" pitch />
<LevelIndicator roll={$roll} tolerance={3} m:color="success" label={(r, ok) => (ok ? "Düz" : `${Math.round(r)}°`)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `roll` | degrees / accessor | `0` | + = clockwise (right side lower); ignored with `source="device"` |
| `pitch` | degrees / `true` / `null` | `null` | the dot; `true` = the device's pitch |
| `tolerance` | degrees | `1.5` | counts as level (snaps) within it |
| `source` | `"device"` | | read the motion sensors |
| `startLabel` | `string` | "Use motion sensors" | the start button (device source) |
| `label` | `(roll, level) => string` | "Level" / "Tilted 4° to the right" | accessible name |
| `color` | color token | accent | colour when level (`m:color` works too) |
| `motion` | `false` / `"none"` | | no smoothing, no glow |
| `class` | class value | | |

## Accessibility

`role="img"` with a name that says the tilt ("Tilted 4° to the right", "Level"); the drawing itself is hidden. The
start button is a normal Button; sensor messages come from `statusMessage` (translated). Reduced motion: no glow, the
line moves without smoothing.

## Composed of

Button
