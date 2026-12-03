# VideoFx

A video, a camera or any frame source with a live filter chain drawn on the GPU (march/vfx, WebGL 2). The chain is
plain JSON (`[{ type, params, on?, mix? }]`), so an EffectChain edits it live. `compare` adds a before / after split
with a draggable handle; the photosensitivity guard watches the output for flashes, warns and softens flashing filters;
the render scale follows the device (`quality`), and off screen nothing is drawn. The video stays a real element: give
VideoFx a VideoPlayer's video as `source`, or a `src` and it plays its own (muted, looping) with a play button.

```tsx
<VideoFx src="/media/clip.webm" filters={[vhs()]} compare />
```

```tsx
import { vhs } from "march/vfx/filters/vhs";
import { lut } from "march/vfx/filters/lut";

let $filters = [vhs({ tracking: 0.3 }), lut()];
<VideoFx src={appUrl("media/video.webm")} filters={$filters} compare split={40} stats />
<EffectChain kind="video" bind:value={$filters} />                      // edits the chain the video draws

<VideoFx source={player.video} filters={() => $filters} controls={false} />   // over a VideoPlayer's element
<VideoFx source={stream} filters={[chromaKey({ bg: "input" })]} inputs={{ background: beachClip }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` | string / `() => string` | — | a video file: VideoFx makes, plays and loops its own `<video>` |
| `source` | video, MediaStream, canvas, image, ImageBitmap or `() => one` | — | frames from your own element (a VideoPlayer's video, a camera) |
| `filters` | `VideoFilter[]` / `() => VideoFilter[]` | `[]` | the chain; a signal or getter updates it live |
| `inputs` | `{ [name]: source }` / `() => …` | — | named extra inputs for filters (a second clip for a key's background, a logo, a depth map) |
| `quality` | `"auto"` / 0.25–1 | `"auto"` | render scale; auto lowers it when frames run late |
| `compare` | boolean / `() => boolean` | `false` | before / after split (BeforeAfter) |
| `split` | number | `50` | where the split starts, 0–100 |
| `guard` | boolean | `true` | the photosensitivity guard (see below) |
| `controls` | boolean | `true` | the play / pause button over its own video (only with `src`) |
| `stats` | boolean / `() => boolean` | `false` | a small badge: frames per second and render scale |
| `autoplay`, `loop`, `muted` | boolean | `true` | its own video only |
| `poster` | string | — | its own video's poster |
| `fit` | `"contain"` / `"cover"` | `"contain"` | how the picture fills the box |
| `ratio` | string | `"16 / 9"` | the box's aspect ratio |
| `time` | `() => number` | the video's time | effect time for keyframed params (`at(…)`) |
| `capture` | boolean | `false` | keeps the canvas drawable into a recording (march/media-out `recordCanvas`) |
| `onReady` | `(fx, video) => void` | — | the renderer runs: `fx.sample(w, h)`, `fx.stats()`, `fx.draw()` |
| `onStats` | `(stats) => void` | — | about twice a second: `fps`, `ms`, `scale`, `drops`, size |
| `onFlash` | `(report) => void` | — | the flash risk changed (`flashes`, `redFlashes`, `red`, `risky`, `safe`) |
| `onError` | `(type, errors) => void` | — | a filter's shader failed to compile (the chain draws without it) |
| `labels` | `{ label, before, after, play, pause, flash, noGl }` | English through t`` | every text, the flash warning too |
| `motion` | boolean | `true` | the warning slides in; `false` (or reduced motion): it appears |
| `class` | | — | extra classes on the figure |

Without WebGL 2 the plain video plays and a line says the filters cannot be drawn.

### Photosensitivity guard and reduced motion

Some filters can flash: strobe, flicker, flash, glitch, datamosh, camcorder, crt, film-8mm, silent-film, hologram (and
the glitch-cut transition). Their definitions say `flashes: true` and give a `soften(params, strength)` that lowers
their rate and amplitude (strobe drops below three changes a second, for instance).

- **Guard** (`guard`, on by default): every third drawn frame VideoFx samples the output small (32 × 18) and runs
  march/vfx/analysis `flashGuard()`, an approximation of WCAG 2.3.1 (Three Flashes or Below Threshold): general flashes
  from the mean relative luminance, and saturated red flashes. Above three flashes a second it reports `risky`, shows a
  warning ("Rapid flashes: softened for safety." or "Strong red flashes: …"; your text in `labels.flash`), calls
  `onFlash` and lowers the strength it gives the renderer, so every flashing filter is softened at once. The strength
  comes back slowly once the output is calm. `guard={false}` turns all of this off; only do that when the person chose
  it.
- **Reduced motion**: when the system asks for reduced motion, flashing filters always run at a quarter of their
  strength (softened), guard or not. Filters that only move (noise, rain, drift) keep running; pause the video or leave
  them out if your page must be still.
- The guard watches what is drawn, so it also catches flashing that comes from the footage itself or from several
  filters together, but it samples at the frame rate: flicker faster than half the frame rate is not seen.

## Accessibility

The picture is a canvas with `role="img"` named "Video with filters" (`labels.label`); its own `<video>` is hidden from
assistive technology (the canvas shows it). The play button is an IconButton named "Play" / "Pause". The flash warning
is an Alert, announced when it appears. The before / after split is BeforeAfter's slider ("Compare before and after",
arrow keys move it). The stats badge is decorative (`aria-hidden`). See the guard and reduced-motion notes above.

## Composed of

BeforeAfter (compare), Alert (flash warning), IconButton (play / pause).
