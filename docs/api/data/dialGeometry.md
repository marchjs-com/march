`dialGeometry(variant, sweep)` returns where things sit on a Gauge's SVG dial: the centre of the needle's hub, the
radius of the scale, the height of the viewBox, and the vertical positions of the readout and the caption. All
numbers are in viewBox units; every Gauge is 200 units wide and scaled to its `size` in px by CSS.

## When to use

It is an internal building block of Gauge, exported for component authors who draw something on a Gauge (through its
`inlay`) or next to it and need to line it up with the hub or the arc. App code does not need it: position content
with Gauge's own props (`readout`, `caption`, `inlay`).

## Parameters

- `variant` — `"speedometer"`, `"tachometer"`, `"half"` or `"vu"` (the `GaugeVariant` type).
- `sweep` — the scale's angle in degrees (90–360), as passed to Gauge.

## Returns

An object `{ cx, cy, r, h, readY, capY }`:

- `vu`: `{ cx: 100, cy: 152, r: 112, h: 126, readY: 92, capY: 106 }` — the hub sits below the visible area so the
  needle swings like a VU meter's.
- any other look with `sweep > 180` (a round dial): `{ cx: 100, cy: 100, r: 88, h: 200, readY: 142, capY: 66 }`.
- a sweep of 180° or less (a half dial): `{ cx: 100, cy: 100, r: 88, h: 150, readY: 130, capY: 68 }`.

`readY / h` is the share of the height where Gauge places its readout (as a CSS `top` percentage).

## Example

```tsx
import { Gauge, dialGeometry } from "march/data";

// a small logo centred above the hub of a 270° dial
const g = dialGeometry("speedometer", 270);
// the inlay box covers the whole face, so the SVG fills it with the same viewBox as the dial
const logo = <svg viewBox={`0 0 200 ${g.h}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
  <text x={g.cx} y={g.cy - 30} text-anchor="middle" font-size="10">TURBO</text>
</svg>;

<Gauge value={$speed} max={240} inlay={logo} />;
```

## Common mistakes

- Mixing pixels and viewBox units: these values are in the 200-wide viewBox, whatever `size` the gauge has.
- Expecting the result to change with `min` / `max`: only the look and the sweep matter.
