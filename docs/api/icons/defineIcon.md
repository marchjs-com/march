`defineIcon(name, shapes, fill?)` creates an icon of your own: a small piece of plain data (a name and a list of shapes
on a 24 by 24 grid) that `<Icon>`, `Button`, `NavMenu` and every other component with an `icon` prop can draw. Use it for
a logo, a brand mark or any glyph that the March set and the icon packs do not have.

## When to use

- Your own artwork (an SVG you exported from a design tool): **defineIcon**.
- An icon that already exists in March's set: import it by name (`import { users } from "march/icons"`).
- An icon from Lucide, Tabler, Phosphor and others: register that pack and use `icon("lucide:user")` from
  `march/icons/packs`.
- A coloured or multi-colour illustration: an icon is single-colour (it uses the text colour), so use an `<img>` or
  inline SVG instead.

## How it works

The function returns a frozen `IconDef`: `{ name, d: [...], fill? }`. Nothing is drawn yet; drawing happens when a
component calls `svgIcon` / `paintIcon`, which build real `<svg>` elements with `createElementNS` (no `innerHTML`, so it
is safe under Trusted Types). The icon is drawn on a `0 0 24 24` viewBox with no fill, a stroke in `currentColor`, round
caps and joins, and a stroke width of `--m-icon-stroke` (1.75 by default; some themes change it). `name` ends up in the
`data-icon` attribute, which is handy when debugging. The call is marked pure, so a bundler drops icons you define but
never use.

## Parameters

Each entry of `shapes` is a string in one of three forms:

- Path data: `"M4 6h16"`, any SVG `d` value.
- Circle: `"o:cx,cy,r"`, for example `"o:12,12,9"`.
- Rectangle: `"b:x,y,w,h,rx"`, for example `"b:3,3,18,18,3"` (`rx` is the corner radius and may be left off).

Parameters:

- `name` — the icon's name; shown in `data-icon`.
- `d` — the array of shapes above, drawn in order.
- `fill` — `false` by default: the shapes are outlines (stroke only). `true` fills them with the current text colour and
  removes the stroke (the `m-svg-fill` class).

## Returns

A frozen `IconDef`. The shapes array is copied, so changing your original array later has no effect.

## Example

```tsx
import { defineIcon, Icon } from "march/icons";
import { Button } from "march/ui";

// a stroked "bookmark" and a filled "dot"
const bookmark = defineIcon("bookmark", ["M6 3h12v18l-6-4-6 4z"]);
const dot = defineIcon("dot", ["o:12,12,5"], true);

function Saved() {
  return (
    <>
      <Button icon={bookmark}>Save for later</Button>
      <Icon of={dot} label="Online" size="lg" />
    </>
  );
}
```

## Common mistakes

- Drawing outside the 24 by 24 grid: the icon is clipped or off-centre. Scale your artwork to fit.
- Putting `fill="..."` or a colour inside a path: shapes take their colour from the text, set `color` on the parent.
- Passing a single string instead of an array for the shapes.
- Using `fill: true` for outlined art: closed shapes become solid blobs, so keep it for glyphs drawn as filled areas.
