`paintIcon(svg, def, cls?, label?)` draws an icon into an `<svg>` element you already have: it sets the attributes and
replaces the element's children with the icon's shapes. Because it reuses the same element, a live icon can change
without being replaced in the DOM. `<Icon>` calls it inside an effect; you call it when you manage the `<svg>` yourself
(a custom component, a canvas-like editor, an icon picker that updates one preview element).

## When to use

- You want to change which icon an existing `<svg>` shows: **paintIcon**.
- You need a new element: **svgIcon**, which creates one and calls `paintIcon`.
- Inside JSX the simplest choice is `<Icon of={…} />`, which already repaints reactively.

## How it works

On the element it sets `viewBox="0 0 24 24"`, `class` (`cls`, plus `m-svg-fill` when the icon has `fill: true`),
`data-icon` (the icon's name) and `focusable="false"`. With a `label` it adds `role="img"` and `aria-label` and removes
`aria-hidden`; without one it removes `role` and `aria-label` and sets `aria-hidden="true"`, so repainting with and
without a label switches the element between meaningful and decorative. Then it calls `replaceChildren` with one SVG
element per shape (`<circle>`, `<rect>` or `<path>`, built with `createElementNS`, no `innerHTML`). If the icon has a
`paint` hook (icons from packs do: grid, stroke width, right-to-left mirroring), it runs last and may change the viewBox
or add classes. Note that `class` is replaced whole each time, so pass every class you want.

## Parameters

- `svg` — the `<svg>` element to draw into.
- `def` — the icon (`IconDef`).
- `cls` — the class attribute; default `"m-svg"` (the base style: 1rem size, currentColor stroke). Include size
  classes yourself (`"m-svg m-svg-lg"`).
- `label` — accessible name; omit for a decorative icon.

## Returns

The same `svg` element, for chaining.

## Example

```ts
import { paintIcon, svgIcon, play, pause } from "march/icons";

// one <svg> for a play/pause toggle, repainted in place
const svg = svgIcon(play, "m-svg m-svg-lg", "Play");
let playing = false;

document.querySelector("#toggle")!.addEventListener("click", () => {
  playing = !playing;
  paintIcon(svg, playing ? pause : play, "m-svg m-svg-lg", playing ? "Pause" : "Play");
});
document.body.append(svg);
```

## Common mistakes

- Forgetting the size class when passing a custom `cls`: the default `"m-svg"` alone gives the 1rem size.
- Calling it with an element that is not an `<svg>` from the SVG namespace (created with `createElement("svg")`): it will not
  render. Use `svgIcon` or `createElementNS`.
- Expecting your own children inside the `<svg>` to survive: they are replaced on every call.
