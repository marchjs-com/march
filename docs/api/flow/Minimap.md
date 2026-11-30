`Minimap` is the small overview map in the corner of a `FlowCanvas`: every node as a tiny block in its type colour, and the
part of the board you are currently looking at as a frame. Click or drag on it to jump there. `FlowCanvas` already shows
one; this is the part itself, for custom layouts.

## When to use

- Do nothing: `FlowCanvas` includes it unless you pass `minimap={false}`.
- Use it directly when you draw your own canvas chrome, or want the overview somewhere else (a side panel, a footer)
  while the canvas has `minimap={false}`.

## Props

- `flow` (required): the `FlowStore` whose nodes and viewport it draws.
- `size` (required): a function returning the canvas size in pixels, `() => ({ w, h })`. It decides how big the "visible
  area" frame is. Read it from the canvas element (for example with `observeSize`), because the minimap cannot know it.
- `label`: a function returning the accessible name; default "Minimap: click to move the view".

## How it works

The map is a fixed 168 x 112 SVG. Its world box is the drawing's bounds joined with the visible area, plus a 40-unit
margin, scaled to fit; blocks are `rect` elements coloured by the node type's colour and by run state (`is-running`,
`is-error` …) through the `m-flow-mm-*` classes. The frame follows `flow.viewport`. Pointer down moves the view so that
the clicked point is centred, and dragging keeps moving it. The wheel does not zoom the canvas under it. It mirrors in
right-to-left pages. It is focusable (`tabindex="0"`) as an `img`.

Everything is computed from signals, so nodes moving or the view panning update it without extra code.

## Example

```tsx
import { createFlow, FlowCanvas, Minimap } from "march/flow";

const flow = createFlow({ types });
let $size = { w: 800, h: 480 }; // update from your own size observer

<div class="stage">
  <FlowCanvas flow={flow} minimap={false} />
  <aside class="overview">
    <Minimap flow={flow} size={() => $size} label={() => "Overview"} />
  </aside>
</div>
```

## Common mistakes

- Passing a constant `size` that does not match the real canvas: the frame will show the wrong visible area.
- Showing both the canvas's own minimap and yours; set `minimap={false}` on the canvas.
- Expecting keyboard panning: the map takes focus, but the canvas's own arrow keys pan the view.
