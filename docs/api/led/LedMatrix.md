`LedMatrix` is a screen made of LEDs, like the dot-matrix displays on buses, shop signs and old arcade machines. You give
it a picture, either an `LedFrame` you drew with `ledFrame` / `setLed` / `blit`, or pixel art written as text rows
(`"..#.."`), and it paints that picture on a `<canvas>` as round LEDs, square pixels or glowing tubes. It is the base
of the whole LED family in `march/led`: PixelFont, PixelSprite, LedEyes and LedBoard all compute a frame and hand it to
an LedMatrix, so they share one look and one painter.

## When to use

- You have your own picture (a level meter, a game board, a small chart, a logo) and want it on an LED screen:
  **LedMatrix**.
- Text that stands still in an LED style: **PixelFont** (it lays the text out for you).
- A built-in pixel emoji or an animated `.led.json` sprite: **PixelSprite**.
- Moving text, several scenes, a clock or a score: **LedBoard**.
- Animated eyes: **LedEyes**.
- An ordinary image or icon: use `Picture` or an icon; an LED screen is decoration with a canvas behind it.

## How it works

`LedMatrix` runs once. It turns `frame` into an `LedFrame` (text rows are parsed with `ledArt` and `palette`, once per
new value) and paints it. When `frame` is a function or a signal, it is followed: every time it gives a new value,
the painter compares the new picture with the one on screen and repaints **only the LEDs whose brightness or color
changed**. Painting happens on the next animation frame, at most once per frame.

- The screen is `cols` × `rows` LEDs. By default it takes the picture's size (32 × 8 when there is no picture). A
  bigger screen centers the picture; a smaller one shows the centered middle of it.
- Each LED is drawn once per color as a small sprite and copied with `drawImage`, so even large screens are cheap.
- The bloom halo is a quarter-size copy of the canvas blurred by CSS (one GPU blit, whatever the LED count).
- While the screen is off screen nothing is painted; when it scrolls back in, every LED is painted again.
- Changing any look prop (`shape`, `gap`, `color`…) repaints all LEDs with the theme colors read again, so a theme
  switch is picked up.
- It renders `<div class="m-led" role="img">` with a `.m-led-screen` holding the halo and the LED canvas (both
  `aria-hidden`). Its width fills the container unless `pitch` fixes the size of one LED.

## Props

- `frame` — the picture: an `LedFrame`, an array of strings (one per row; `"."` or a space is off, any other character
  is lit), or a function / signal returning one of these. Nothing: an empty screen.
- `palette` — colors for the characters of text art, `{ r: "#f33", y: "#fc0" }`. Characters not listed use the screen
  color. Ignored when `frame` is an `LedFrame` (it carries its own colors).
- `cols` / `rows` — screen size in LEDs; default the picture's size (32 × 8 without a picture). Minimum 1.
- `shape` — `"round"` (default) lens-like LEDs, `"square"` pixels, `"tube"` upright glowing capsules.
- `gap` — space between LEDs as a share of one LED's cell, 0–0.8. Default 0.18.
- `roundness` — corner radius of `"square"` pixels, 0 (sharp) to 1 (round). Default 0.3.
- `bloom` — blur of the glow around lit LEDs in px (0–40). Default 6; `0` or `false` removes the halo canvas.
- `ghost` — how visible unlit LEDs are, 0 (invisible) to 0.4. Default 0.1: you see the grid.
- `scanlines` — `true` draws thin dark horizontal lines over the screen, like an old monitor.
- `color` — `"rgb"` (default): each LED uses its own stored color, LEDs without one use the theme accent. `"theme"`:
  every LED in the accent. `"amber"`, `"green"`, `"red"`, `"blue"`, `"white"`: one classic LED color for all.
  A theme color token (`"brand-pink"`) colors all LEDs with it. Any value other than `"rgb"` ignores stored colors.
- `panel` — `"dark"` (default): a black panel in light and dark themes (LEDs glow best on black). `"theme"`: the
  page's raised surface with a border. `"none"`: no panel and no padding.
- `pitch` — size of one LED in px; the screen is then `cols × pitch` wide (never wider than its container).
- `label` — the accessible name: what the picture shows. Default "LED display" (translated).
- `class` — extra classes on the root.

All props except `class` accept a plain value or a signal / function.

## Example

```tsx
import { LedMatrix, ledFrame, setLed, ledColor } from "march/led";
import { Button } from "march/ui";

const GREEN = ledColor("#3ddc84"), RED = ledColor("#ff3b5c");

function VolumeMeter() {
  let $level = 6;                          // how many of the 16 columns are lit
  const f = ledFrame(16, 4);              // one buffer, reused for every picture
  // Reading $level inside the function makes it live: LedMatrix calls it again on every change.
  const picture = () => {
    const level = $level;
    f.lit.fill(0); f.rgb.fill(0);          // clear brightness AND color
    for (let x = 0; x < level; x++) for (let y = 0; y < 4; y++) setLed(f, x, y, 255, x >= 12 ? RED : GREEN);
    return f;
  };
  return <div>
    <LedMatrix frame={picture} shape="square" pitch={14} label={`Volume ${$level} of 16`} />
    {/* text art with a palette: no frame helpers needed */}
    <LedMatrix frame={[".r.r.", "rrrrr", ".rrr.", "..r.."]} palette={{ r: "#ff3b5c" }} pitch={10} label="Heart" />
    <Button on:click={() => { $level = Math.max(0, $level - 1); }}>Quieter</Button>
    <Button on:click={() => { $level = Math.min(16, $level + 1); }}>Louder</Button>
  </div>;
}
```

## Accessibility and keyboard

The root is `role="img"` with `aria-label` from `label`; the canvases are hidden from assistive technology. Write a
label that says what the picture means ("Volume 6 of 16"), and make it live when the picture changes. The screen is
not focusable and has no keyboard behaviour; it only moves when its picture changes.

## Common mistakes

- Mutating a frame in place and returning the same object from a function that reads no signal: nothing tells
  LedMatrix to look again. Read a signal in the function (as above) or pass a new frame.
- Clearing only `f.lit`: unlit LEDs still show their old color in the faint ghost. Clear `f.rgb` too.
- Passing `palette` with an `LedFrame`: it only colors text art. Color frames with `setLed(…, ledColor("#f80"))`.
- Expecting per-LED colors with `color="amber"`: any value but `"rgb"` paints every LED in one color.
- Importing from `march/ui`: the LED family has its own entry, `march/led`.
