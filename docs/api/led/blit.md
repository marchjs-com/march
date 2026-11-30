`blit(dst, src, dx, dy, scale?, rgb?)` stamps one LED frame onto another: the picture `src` is copied into `dst` with
its top-left corner at (`dx`, `dy`). It is how you build a scene out of pieces: a sprite on a background, a glyph in a
line of text, a logo in the middle of a board. PixelFont, PixelSprite and LedMatrix use it to center and place
pictures.

## When to use

- Placing a ready picture (from `ledArt`, `layoutText` or another frame) at a position: **blit**.
- Setting single LEDs: `setLed`.
- Showing one picture on a bigger screen, centered: you do not need blit, give `LedMatrix` bigger `cols` / `rows`.

## How it works

- Positions are rounded to whole LEDs. Parts of `src` that fall outside `dst` are clipped, so negative positions and
  pictures larger than the target are fine (that is how scrolling is drawn).
- Only **lit** LEDs of `src` are copied. Unlit ones leave `dst` as it was, so `src` behaves like a sprite with
  transparency. To replace an area, clear it first.
- `scale` multiplies the brightness of every copied LED: `0.5` gives a dimmer copy (a shadow, a fading echo).
  Results are clamped to 0–255.
- `rgb` recolors every copied LED with one stored color (from `ledColor`); `0` forces the screen's color. Without it
  each LED keeps its color from `src`.
- It writes into `dst` in place and returns nothing.

## Parameters

- `dst` — the frame drawn into.
- `src` — the frame copied.
- `dx`, `dy` — where `src`'s top-left LED lands in `dst`.
- `scale` — brightness factor. Default 1.
- `rgb` — one color for the whole copy (`ledColor(…)`), or leave it out to keep `src`'s colors.

## Example

```tsx
import { onCleanup } from "march";
import { LedMatrix, ledFrame, ledArt, blit, ledColor } from "march/led";

const SHIP = ledArt([".#.", "###", "#.#"]);

function Scene() {
  let $x = 0;
  const id = setInterval(() => { $x = ($x + 1) % 32; }, 120);
  onCleanup(() => clearInterval(id));
  const picture = () => {
    const f = ledFrame(32, 8);
    blit(f, SHIP, $x - 2, 5, 0.3);                       // a faint trail one step behind
    blit(f, SHIP, $x, 5, 1, ledColor("#4aa8ff"));        // the ship in blue
    return f;
  };
  return <LedMatrix frame={picture} pitch={10} label="A ship flying right" />;
}
```

## Common mistakes

- Expecting unlit LEDs of `src` to erase `dst`: they are transparent. Clear the frame (`f.lit.fill(0)`) first.
- Passing a hex string as `rgb`: convert it with `ledColor`.
