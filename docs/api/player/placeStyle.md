`placeStyle(position)` turns the position data of a cue (`cue.position`, from WebVTT `line` / `position` / `align`, ASS anchors and TTML regions) into a style object that places the caption box inside its overlay. It returns `null` when the cue has no position, so the caption stays in the normal flow at the bottom or top.

## When to use

- You draw positioned captions yourself and want the same placement as `CaptionOverlay`.
- Testing how a caption file places its lines.
- Not for the viewer's `position: "top" | "bottom"` preference: that is a setting, not cue data.

## Parameters

- `position`: a `CuePosition` or `undefined`. Fields: `line` (a number of lines from the top, negative from the bottom, or a percentage string), `position` (horizontal percent), `size` (box width percent, limited to 5 to 100), `align`, `anchor` (ASS numpad 1 to 9) and `vertical`.

## Returns

A record of style names to strings (`top`, `bottom`, `left`, `right`, `textAlign`, `width`, `transform`), or `null` when nothing places the cue (no `line`, `position`, `size`, vertical writing or non-default anchor). Without `line` and `position`, an anchor gives the ASS corner: 7 to 9 top, 4 to 6 middle, 1 to 3 bottom, with the column picking left, centre or right. Numeric `line` counts in `1.45em` rows; the box is centred on its `position` unless `align` is `start` or `end`.

## Example

```tsx
import { placeStyle } from "march/player";

placeStyle(undefined); // null: stays in the normal flow
placeStyle({ line: 2, position: 50, align: "center" }); // top: 2 rows, centred on 50%
placeStyle({ anchor: 8 }); // top centre (ASS numpad 8)

export const Box = (p: { cue: any; children: unknown }) => (
  <div style={{ position: "relative", aspectRatio: "16 / 9" }}>
    <span style={{ position: "absolute", ...placeStyle(p.cue.position) }}>{p.children}</span>
  </div>
);
```

## Common mistakes

- Applying the result to an element that is not `position: absolute` inside a relative box: the offsets mean nothing there.
- Passing the whole cue: pass `cue.position`.
