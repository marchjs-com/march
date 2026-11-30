`ledColor(c)` converts a color you write (`"#f80"`, `"#ff8800"` or the number `0xff8800`) into the number an `LedFrame`
stores for each LED. Frames keep colors as `0xRRGGBB + 1` in a `Uint32Array`, so that `0` can mean "no color of its
own: use the screen's color". You need `ledColor` whenever you pass a color to `setLed`, `blit` or `layoutText`.

## When to use

- Coloring LEDs you draw yourself: `setLed(f, x, y, 255, ledColor("#3ddc84"))`.
- Recoloring a stamped picture: `blit(f, logo, 0, 0, 1, ledColor("#ff3b5c"))`.
- Coloring laid-out text: `layoutText("OK", { rgb: ledColor("#ffd23f") })`.
- Not needed for `palette` objects (LedMatrix, ledArt, sprites) or the `ink` / `color` props: they take color strings
  and convert them for you.

## How it works

- A string must be `#` plus 3 or 6 hex digits (case does not matter, spaces around are trimmed). Short form doubles
  each digit: `"#f80"` is `#ff8800`.
- A number is read as `0xRRGGBB` (only the low 24 bits are kept); negative numbers give 0.
- Anything else (`"red"`, `"rgb(…)"`, `"var(--x)"`, `null`, `undefined`) gives 0, the screen's color. There is no
  error: check your input if an LED keeps the default color.

## Parameters

- `c` — a hex color string, a `0xRRGGBB` number, or nothing.

## Returns

The stored color, `0xRRGGBB + 1`, or `0` for "the screen's color". Example: `ledColor("#f80") === 0xff8801`.

## Example

```tsx
import { LedMatrix, ledArt, blit, ledFrame, ledColor } from "march/led";

// compute the stored colors once, outside the drawing function
const STATUS = { ok: ledColor("#3ddc84"), warn: ledColor("#ffd23f"), down: ledColor("#ff3b5c") };
const DOT = ledArt(["##", "##"]);

function StatusLights(props: { states: ("ok" | "warn" | "down")[] }) {
  const picture = () => {
    const f = ledFrame(props.states.length * 3, 2);
    props.states.forEach((s, i) => blit(f, DOT, i * 3, 0, 1, STATUS[s]));
    return f;
  };
  return <LedMatrix frame={picture} pitch={12} label={props.states.join(", ")} />;
}
```

## Common mistakes

- Expecting `ledColor(0)` to mean "default": the number 0 is black (`#000000`) and returns 1. Leave the argument out
  of `setLed` / `blit` for the screen's color.
- Using colors when the screen has `color="amber"` (or any value but `"rgb"`): stored colors are ignored there.
