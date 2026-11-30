`packPaint(svg, def)` is the finishing step of every pack icon. `paintIcon` calls it (as the icon's `paint` hook) right
after it has put the shapes into the `<svg>`, and it applies what is special about icons from icon packs: their own
grid, their own stroke width, mirroring in right-to-left text and even-odd fills. It is an internal building block that
`packIcon` attaches for you; app code never calls it.

## When to use

- Almost never directly. To make pack-style icons use **packIcon**; to draw icons use `<Icon>` / `svgIcon` / `paintIcon`.
- You write your own `IconDef` by hand and want the same finishing: set `paint: packPaint` and the `vb` / `sw` / `rtl` /
  `eo` fields yourself.

## How it works

It reads the extra fields of the icon (`PackIconDef`) and edits the already painted `<svg>`:

- `vb` set: the `viewBox` attribute becomes it (Phosphor `"0 0 256 256"`, Material Symbols `"0 -960 960 960"`).
- `rtl` true: adds the class `m-svg-rtl`; the stylesheet flips it horizontally only when the text direction is
  `rtl`.
- `sw` set: writes `stroke-width` on every shape. Written on the shape it beats the inherited `--m-icon-stroke`, and it
  disappears when the `<svg>` is repainted with another icon, because the shapes are replaced.
- `eo` set: adds `fill-rule="evenodd"` to the shapes at those indexes (icons with holes).
- Filled icons (`fill: true`) are handled by `paintIcon` itself through `m-svg-fill`.

Fields that are missing do nothing, so on a plain icon it is a no-op.

## Parameters

- `svg` — the `<svg>` that `paintIcon` has just filled with shapes.
- `def` — the icon, read as a `PackIconDef`.

## Returns

Nothing (`void`).

## Example

```ts
import { packPaint, type PackIconDef } from "march/icons/packs";
import { svgIcon } from "march/icons";

// an icon built by hand with the hook: a 16x16 arrow, 1.5 stroke, mirrored in RTL pages
const back: PackIconDef = {
  name: "back", d: ["M13 8H3", "M7 4 3 8l4 4"],
  vb: "0 0 16 16", sw: 1.5, rtl: true, paint: packPaint,
};

document.body.append(svgIcon(back, "m-svg m-svg-lg", "Back")); // viewBox "0 0 16 16", stroke-width 1.5
```

## Common mistakes

- Calling it yourself after `paintIcon`: the hook already runs; a second call only repeats the same writes.
- Expecting `sw` to survive on other icons: it is written per shape, so the next icon starts clean.
- Mirroring with your own CSS when `rtl: true` already does it.
