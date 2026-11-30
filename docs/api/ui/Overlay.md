`Overlay` adds a decorative layer inside a box: a background photo, a muted looping video, an SVG pattern, a canvas
you draw with a function, or one of eight ready CSS effects (`glass`, `gradient`, `mesh`, `noise`, `vignette`,
`spotlight`, `grid`, `dots`). You place one or more `<Overlay>` elements as children of the box; the box becomes their
positioning and stacking context, layers stack in the order you wrote them, and they sit *behind* the box's content
unless you mark one `front`. Overlays never get in the way: clicks, hover, touch and scrolling pass through to what is
underneath, and screen readers ignore them.

## When to use

- A hero section, card or banner that needs a visual background or a texture: **Overlay**.
- A frosted-glass panel over a busy background: `<Overlay effect="glass" front />` inside the panel.
- An image that is content (it says something): **Picture** or **Media**, not an overlay.
- A small sign in a corner: **CornerMark**. A modal layer over the page: **Dialog**.

## How it works

`Overlay` runs once and returns a `<div class="m-ov">` that is absolutely positioned inside its parent. In the next
microtask it gives the parent the class `m-ov-host` (`position: relative; isolation: isolate`), so the parent needs
nothing from you.

- **Kind** is decided once: `draw` → canvas; `effect` without `src` / `svg` → CSS effect; `svg` → inline SVG;
  otherwise `type`, or the `src` extension (video extensions → video, `.svg` → SVG image, anything else → image).
- **Stacking.** Background layers get a negative `z-index` (behind the content but above the host's own background),
  `front` layers a positive one; within each group the order is the insertion order or `layer`.
- **Geometry** (`inset`, sides, `fit`, `position`, `blend`) is written as CSS variables through the CSSOM, never as an
  inline `style` attribute, so it works under a strict Content-Security-Policy. `opacity` and `front` follow signals;
  the others are read once. The image's `src` also follows a signal.
- **Video** is muted, looped, inline, without controls, and plays only while at least 5 % of it is visible. The
  `poster` shows until the video plays. On save-data, a 2G connection or reduced motion (`quietMedia()`), the video is
  never loaded and the poster stays.
- **Canvas** is sized to the layer in device pixels (up to 3×) and redrawn when it resizes. With `animate` it redraws
  every frame on the motion engine's clock while visible; with `quietMedia()` it is drawn once and stays still.
- `spotlight` and `draw` track the pointer over the host (`--m-ov-x` / `--m-ov-y`, and `info.pointer`).
- Video and canvas code are loaded as a separate chunk only when used; everything stops when the overlay's owner is
  disposed.

## Props

- `src` — image or video URL; accepts a signal (for images). `type` — force `"image"`, `"video"` or `"svg"`.
- `srcset` / `sizes` — responsive image sources.
- `poster` — the video's still image, also the fallback on save-data / reduced motion.
- `alt` — a meaningful description of an image layer; the layer is then an image assistive technology can read (it is not
  `inert`). Without it the layer is `aria-hidden`.
- `svg` — an inline SVG element (or a component result); it inherits the colour of `m:color`.
- `draw` — `(ctx, info) => void`. `info` has `width`, `height` (CSS px), `dpr`, `time` (ms since start), `theme`
  (`primary`, `text`, `surface`, `bg`, `cat[8]` as CSS colours) and `pointer` (`{ x, y }` or `null`).
- `animate` — with `draw`, redraw every frame. Default `false`.
- `effect` — one of the eight CSS effects; colour it with `m:color` (`spotlight`, `vignette`, `dots`, `grid`).
- `fit` / `position` — `object-fit` (default `"cover"`) and `object-position` (default `"center"`) of image / video.
- `inset`, `top`, `bottom`, `start`, `end`, `left`, `right` — distance from the edges: a number is a space step
  (`2` → `--m-space-2`), a string any CSS length. Default `0`. `start` / `end` follow the text direction.
- `opacity` — 0–1, accepts a signal. `blend` — a `mix-blend-mode` value.
- `front` — above the content. Default behind. `layer` — explicit order number.
- `interactive` — let the layer receive pointer input (rare). Default `false`.
- `class` — extra classes on the layer.

## Example

```tsx
import { Overlay, Button } from "march/ui";

function Hero() {
  return <section class="hero">
    {/* bottom to top: video (poster on slow connections), darkening, then the content */}
    <Overlay src="media/waves.webm" poster="media/waves.jpg" />
    <Overlay effect="vignette" />
    <h1>Ship faster</h1>
    <Button variant="primary" href="/start">Get started</Button>
  </section>;
}

// a canvas that follows the pointer, in the theme's colours
const Glow = () => <div class="card">
  <Overlay animate draw={(ctx, { width, height, pointer, theme }) => {
    const p = pointer ?? { x: width / 2, y: height / 2 };
    ctx.fillStyle = theme.cat[1]!;
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(p.x, p.y, 80, 0, Math.PI * 2); ctx.fill();
  }} />
  <Overlay effect="glass" front inset={2} />
  <p>Card content stays clickable.</p>
</div>;
```

## Accessibility and keyboard

Overlays are decoration: `aria-hidden`, `inert`, `pointer-events: none`, so they are never focused, read or clicked. The
exception is an image with a meaningful `alt`: it is not inert and is read as an image (it still lets clicks through).
Do not put text people must read into an overlay; keep it in the content. Videos and animated canvases pause off
screen and stay still under reduced motion or save-data.

## Common mistakes

- Giving `alt` to a layer that is only decoration: a layer with an `alt` is read out, so leave `alt` off a texture or a
  background photo. Put important images in the content with Picture.
- Changing `src` from an image to a video URL later: the kind is fixed when the overlay is created; render a new one.
- A video that never plays: browsers only autoplay muted video (Overlay mutes it) and Overlay skips it on save-data
  and reduced motion; always give a `poster`.
- Putting an Overlay inside a host that is itself `position: absolute` or `fixed`: the `m-ov-host` class sets
  `position: relative` and may win over your rule. Wrap the content in an inner element and host the overlay there.
