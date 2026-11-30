`paletteOpen()` tells you whether the command palette is open. It reads the palette's shared open state, so inside an
effect, a computed value or a JSX binding it is **reactive**: whatever uses it updates when the palette opens or
closes.

## When to use

- Hide or change something while the palette is up (pause a shortcut, dim the page, stop a timer).
- A toggle: `paletteOpen() ? closePalette() : openPalette()`.
- Marking the "Search" button as pressed while the dialog is open.

## Returns

`boolean`: `true` while the palette dialog is open, `false` otherwise. It becomes true as soon as `openPalette()` runs
(or the shortcut is pressed), even before the dialog code has finished loading for the first time.

## Example

```tsx
import { paletteOpen, openPalette, closePalette } from "march/ui";
import { Button } from "march/ui";

function SearchToggle() {
  // `paletteOpen()` is read inside JSX, so `pressed` follows it
  return <Button variant="ghost" pressed={paletteOpen()}
    on:click={() => (paletteOpen() ? closePalette() : openPalette())}>
    Search
  </Button>;
}

// Keep a global shortcut quiet while the palette owns the keyboard
window.addEventListener("keydown", (e) => {
  if (paletteOpen()) return;
  if (e.key === "g") goHome();
});
```

## Common mistakes

- Reading it once outside a reactive place (`const open = paletteOpen();` at the top of a component) and expecting it to
  change: the value is a snapshot there. Read it inside JSX, an effect or a computed value.
- Using it to open the palette: it only reports. Open with `openPalette()`.
