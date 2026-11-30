`parallaxLayers(container, options?)` gives a group of children different depths: as the container scrolls through the
screen, each child moves at its own speed, so a hero with a sky, mountains and a foreground seems to have real space
between its layers. You mark each layer with `data-depth` (from -1 to 1) and call the function once on the container.

## When to use

- A scene made of stacked layers (a hero, a landing section, an illustration): **parallaxLayers**.
- One element with one speed: the **parallax** action.
- Layers that react to the mouse or tilt, not to scroll: `use:hoverParallax`.
- A section whose steps appear one after another while a stage stays fixed: **stickyReveal**.

## How it works

The function finds the layers (`[data-depth]` by default) and builds one paused timeline in the engine: each layer moves
vertically between `+d/2` and `-d/2` pixels, where `d = depth * strength`. That timeline is not played but scrubbed:
**onScrollProgress** gives the container's passage through the viewport (0 when it starts entering at the bottom, 1 when
it has left at the top) and the timeline is seeked to that point. So all layers share one clock and one scroll listener.

- Depth 1 (with the default `strength` of 120) travels 120 px over the passage, from 60 px below its place to 60 px
  above, which is faster than the page: it seems close to the viewer.
- Depth 0 does not move. A negative depth does the reverse: it lags behind the page, like something far away. Depth -1
  is a background; -0.2 is a barely moving backdrop.
- A layer matched by a custom `selector` that has no `data-depth` attribute counts as 0.5.
- At the middle of the passage every layer is back in its own place, so design the layout for that moment.
- Reduced motion: the layers stay at the middle position (no offset). "Pause all" stops the updates.

The function returns a stop function that removes the listeners and cancels the timeline, which returns the layers to
their own styles.

## Parameters

- `container` - the element that holds the layers; by default its own passage through the viewport is measured.
- `options` - all optional:
  - `strength` - pixels a depth-1 layer travels over the passage. Default `120`.
  - `selector` - which descendants are layers. Default `"[data-depth]"`.
  - `source`, `track`, `range`, `axis` - as in **onScrollProgress**: a scrolling box instead of the page, a different
    element to measure (default the container), a sub-window of the passage, horizontal scrolling. Note that the layers
    still move vertically.

## Returns

A stop function.

## Example

```tsx
import { parallaxLayers } from "march/motion";

// an action: it gets the hero element and returns its cleanup
const scene = (hero: HTMLElement) => parallaxLayers(hero, { strength: 160 });

export const Hero = () => <header class="hero" use:scene style="overflow:hidden;position:relative;height:70vh">
  <img src="/media/sky.jpg"       alt="" data-depth="-0.8" />   {/* far: lags behind the scroll */}
  <img src="/media/mountains.png" alt="" data-depth="-0.3" />
  <img src="/media/trees.png"     alt="" data-depth="0.4" />    {/* near: slides faster than the page */}
  <h1 data-depth="0">Over the hills</h1>
</header>;
```

## Common mistakes

- Using it on a container that is smaller than its layers' travel without `overflow: hidden`: the layers' edges show.
  Oversize the images by roughly `strength / 2` on top and bottom.
- Expecting `data-depth` numbers outside -1..1 to be clamped: they are not, they simply move further.
- Setting `transform` on a layer yourself: the timeline owns that property while it runs.
- Calling it before the layers are in the DOM: they are collected once, when you call.
