`Parallax` stacks several layers (images or any nodes) and moves them at different speeds while the section scrolls past, so
the scene seems to have depth: the far sky drifts slowly, the near hills move faster. With `pointer` the layers also shift
a little with the mouse, each by its own depth. It is the scenery behind a hero or a story section.

## When to use

- A decorative layered scene behind headline content: **Parallax**. It is also what `Hero variant="parallax"` uses; pass
  `layers` to the hero instead of building it yourself.
- A single background picture or video: `Overlay` or `VideoBackground`.
- Content that appears as you scroll: `Reveal`; content that changes with scroll position: `ScrollStory`.

## How it works

`Parallax` renders `<div class="m-plx">` containing one `Overlay` per layer and, above them, a content box with your
`children`. A layer is `{ src?, alt?, content?, speed?, depth?, bleed?, opacity?, blend?, class? }`:

- `src` draws an image; without `src`, `content` (any node: an SVG, shapes, text) is used. The first layer in the list is
  the farthest and sits at the back; later layers are in front.
- **Scroll.** `speed` sets how fast the layer moves while the section passes: `0` follows the section (no parallax), a
  positive value (for example `0.3`) makes it lag behind the page like something far away, a negative value (`-0.2`)
  makes it move faster like something near. The default is `0.2`. The movement is driven by the motion core and only
  changes `transform`, so it does not re-layout.
- **Pointer.** With `pointer` greater than 0 (the strength multiplier; default 0 = off) the layer contents follow the mouse
  with a spring. `depth` is the layer's travel in pixels at the edge of the section (default `speed × 60`). The pointer
  code is loaded only when `pointer` is used.
- **Bleed.** Layers are drawn larger than the section so their edges never show while they move; `bleed` is the extra
  room (default `12%`).
- `opacity` and `blend` (a CSS blend mode) blend the layers together; `class` adds a class to one layer.
- `height` is the minimum height of the section (default `26rem`). Reduced motion leaves the layers still.

## Props

- `layers` (required) — the layers, farthest first.
- `pointer` — pointer-follow strength (default 0).
- `height` — minimum height as a CSS length.
- `children` — content above the layers.
- `class` — extra class on the root.

## Example

```tsx
import { Parallax } from "march/landing";

function Scene() {
  return <Parallax
    height="32rem"
    pointer={1}
    layers={[
      // far: lags behind the page
      { src: "/img/sky.jpg", alt: "", speed: 0.5 },
      { src: "/img/hills.png", alt: "", speed: 0.25, blend: "multiply", opacity: 0.9 },
      // near: moves faster than the page
      { content: <svg viewBox="0 0 200 60" width="200"><circle cx="30" cy="30" r="20" /></svg>, speed: -0.2 },
    ]}
  >
    <h2 class="scene-title">Built for the long road</h2>
  </Parallax>;
}
```

## Accessibility and keyboard

Layers are decoration: give images an empty `alt` unless they carry meaning, and put the real message in `children`, which is
ordinary content in the reading order. Nothing is focusable. With reduced motion the layers stay still.

## Common mistakes

- Large `speed` values on small sections: layers travel far and may show gaps; raise `bleed` or lower `speed`.
- Putting the important text in a layer's `content`: it moves and may be covered; use `children`.
- Giving every layer the same `speed`: there is no depth then; vary them.
- Using `pointer` on touch-only designs: it follows a mouse; on phones only the scroll effect is visible.
