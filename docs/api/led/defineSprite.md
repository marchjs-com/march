`defineSprite(name, sprite)` registers your own pixel drawing under a name, so it can be used exactly like a built-in
one: `<PixelSprite sprite="name">`, `{ emoji: "name" }` in a LedBoard scene, and `:name:` inside any LED text. Use it
for your logo, a mascot or app-specific icons that should appear in LED messages.

## When to use

- A drawing you want to reference by name, especially inside text (`"Welcome :logo:"`): **defineSprite**.
- A drawing used in one place only: pass the sprite object straight to `<PixelSprite sprite={…}>`; no registration.
- A drawing stored as a `.led.json` file: read it with `parseLedJson`, then register it.

## How it works

The sprite is stored in the shared table of LED sprites (the same table the built-ins live in), so the name is known
to every LED part on the page. Registering an existing name replaces it, built-ins included: redefining `"heart"`
also changes the fallback shown for unknown names. The table is not reactive: register before the components that use
the name are rendered, typically at module level or at app start.

A sprite has `frames` (one or more frames, each an array of row strings, `"."` or space off), and optionally
`palette` (`{ character: "#color" }`), `fps` (default 4), `loop` (default true) and `w` / `h` (screen size; default
the frame size).

## Parameters

- `name` — the name. To work as a `:name:` token in text it may use letters (capitals too), digits, dashes and
  underscores (`"my-logo"`, `"My_Logo_1"`). The new name is added to `LED_SPRITE_NAMES`.
- `sprite` — the sprite object.

## Returns

Nothing.

## Example

```tsx
import { defineSprite, LedBoard, PixelSprite } from "march/led";

// registered once, when the module loads
defineSprite("bike", {
  fps: 4,
  palette: { w: "#e8eefc", r: "#ff3b5c" },
  frames: [
    ["....rr..", "...r....", "..rrr...", ".ww..ww.", "w..ww..w", "w..ww..w", ".ww..ww.", "........"],
    ["....rr..", "...r....", "..rrr...", ".ww..ww.", "w.w..w.w", "w.w..w.w", ".ww..ww.", "........"],
  ],
});

function Delivery() {
  return <div>
    <PixelSprite sprite="bike" label="Courier on the way" pitch={8} />
    <LedBoard text="On its way :bike: 12 min" rows={8} />
  </div>;
}
```

## Common mistakes

- Upper case or spaces in the name: PixelSprite finds it, but `:My Logo:` in text is never recognised.
- Registering after the components rendered: a PixelSprite or PixelFont that already looked the name up does not look
  again. Register first.
- Expecting the name in `LED_SPRITE_NAMES`: that list holds only the built-ins.
