`PixelSprite` shows a small pixel drawing on an LED screen, either still or animated frame by frame like a GIF. You
pick one of the 30 built-in 8 × 8 drawings by name (`"heart"`, `"fire"`, `"rocket"`, `"check"`…) or pass your own
sprite in the `.led.json` format (`{ fps, palette, frames }`). It is an `LedMatrix` underneath, so every LED look prop
(`shape`, `color`, `bloom`, `pitch`…) works on it too.

## When to use

- A pixel emoji or icon as decoration, a status mark or a playful accent in an LED-styled UI: **PixelSprite**.
- An emoji inside a line of LED text: write `:heart:` in **PixelFont** or **LedBoard** text instead.
- An emoji as one scene among others on a sign: `{ emoji: "heart" }` in **LedBoard** `scenes`.
- A picture you compute (a meter, a game): **LedMatrix** with your own frame.
- A normal icon in buttons, menus or text: an icon from `march/icons`.

## How it works

- `sprite` is resolved to a sprite object: a built-in or `defineSprite` name, or your object. An unknown name (or none), or an object with an empty
  `frames` list, shows the heart. The sprite's frames are parsed into LED frames once and cached; a given `fps` reads
  those cached frames too, so changing `fps` never parses again.
- A sprite with two or more frames plays at `fps` (the prop, else the sprite's own `fps`, else 4). A sprite with
  `loop: false` stops on its last frame.
- Time comes from the motion engine's clock: the global motion speed and pause apply, and nothing runs while the
  sprite is off screen. Under reduced motion, with `motion={false}` / `"none"`, or with `playing={false}`, it shows
  the frame `frameIndex` (default 0) and does not tick.
- The screen is the sprite's size (its `w` / `h`, else its frame size). Larger `cols` / `rows` center the drawing.
- The accessible name is the sprite name with dashes as spaces (`"thumbs-up"` → "thumbs up"), or "Pixel drawing" for
  your own object, unless you give `label`.

## Props

- `sprite` — a built-in name (see `LED_SPRITE_NAMES`), a name registered with `defineSprite`, or a sprite object.
- `fps` — frames per second, overriding the sprite's own. Default: the sprite's `fps` (4 when it has none).
- `playing` — `true` (default) plays the frames; `false` holds `frameIndex`.
- `frameIndex` — the frame shown while not playing (or under reduced motion), clamped to the frame count. Default 0.
- `cols` / `rows` — screen size in LEDs; default the sprite's size. A bigger screen centers it.
- `motion` — `false` or `"none"`: no frame animation, as under reduced motion.
- `label` — the accessible name; default the sprite's name.
- `class` — extra classes on the root (it also carries `m-pixel-sprite`).
- `shape`, `gap`, `roundness`, `bloom`, `ghost`, `scanlines`, `color`, `panel`, `pitch` — the LED look, exactly as on
  LedMatrix. With a single `color` ("amber", "green"…) the drawing still reads: faces and features are holes, not dark
  pixels.

Every prop except `class` accepts a plain value or a signal.

## Example

```tsx
import { PixelSprite } from "march/led";
import { Button } from "march/ui";

// your own two-frame sprite in the .led.json shape
const blinkDot = { fps: 2, palette: { g: "#3ddc84" }, frames: [["gg", "gg"], ["..", ".."]] };

function OrderStatus(props: { ready: boolean }) {
  let $paused = false;
  return <div class="status">
    {/* the drawing follows the prop: fire while cooking, a check when ready */}
    <PixelSprite sprite={props.ready ? "check" : "fire"} pitch={10}
      label={props.ready ? "Order ready" : "Cooking"} playing={!$paused} />
    <PixelSprite sprite={blinkDot} cols={4} rows={4} color="green" pitch={6} label="Live" />
    <Button variant="ghost" on:click={() => { $paused = !$paused; }}>{$paused ? "Play" : "Pause"}</Button>
  </div>;
}
```

## Accessibility and keyboard

The root is an image (`role="img"`) named by `label` or the sprite name. When the drawing carries meaning, say the
meaning ("Order ready"), not the picture ("check"). It has no keyboard interaction. Animation stops under the user's
reduced-motion setting, and `playing` lets you offer a pause.

## Common mistakes

- A typo in the name (`"thumbsup"`): there is no error, the heart shows. Check against `LED_SPRITE_NAMES`.
- Writing a new sprite object inline in JSX that also reads a signal: the object is rebuilt on every change and its
  frames are parsed again. Define sprites once, outside the component.
- Expecting `frameIndex` to pick the frame while playing: it only applies when the sprite is not animating.
- An empty `frames` array: `{"frames":[]}` is no sprite (`parseLedJson` gives `null`), so the heart shows. Give at
  least one frame.
