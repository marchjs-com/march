`closePalette()` closes the command palette from code. The palette already closes itself when you press Escape, click
outside it, or run a result; call this function when your own code must close it, for example when an app action you
trigger from somewhere else moves focus, or a route change should dismiss it.

## How it works

It sets the palette's shared open state to false. The dialog (a `Dialog`) closes and gives focus back to the element
that had it before the palette opened. Calling it when the palette is already closed does nothing.

Running a command or page from the palette closes it for you first and then runs the command, so a command's `run`
does not need to call `closePalette()`.

## Returns

Nothing (`void`).

## Example

```tsx
import { closePalette, paletteOpen, openPalette } from "march/ui";
import { effect } from "march";

// Close the palette whenever the user navigates by another route
effect(() => {
  void currentPath();       // your router signal
  if (paletteOpen()) closePalette();
});

// A toggle for a toolbar button
const togglePalette = () => (paletteOpen() ? closePalette() : openPalette());
```

## Common mistakes

- Calling it inside a command's `run` to close the palette: it is already closed when `run` is called.
- Expecting the typed text to be kept: each open starts with an empty search.
