`openPalette()` opens the command palette (the Ctrl/⌘+K search dialog) from code. Use it behind any control that is not
the built-in shortcut or `PaletteButton`: a menu item, a toolbar icon, a "Search" link in a mobile header, or a
keyboard shortcut of your own such as `/`.

## How it works

The palette's open state is one shared signal. `openPalette()` sets it to true. If the app did not render a
`<CommandPalette />` at all, `openPalette()` first mounts a default palette (no `ask`, default texts) on the page, so
the call always does something. When the app did render one, that one opens, with its own props.

The dialog code is loaded on first open, so the very first call can show the dialog a moment later; call
`preloadPalette()` earlier (on hover, on idle) to avoid the delay. Each time the palette opens it starts with an empty
search.

## Returns

Nothing (`void`). Call `closePalette()` to close it, or read `paletteOpen()` to know whether it is open.

## Example

```tsx
import { openPalette, preloadPalette, registerCommands } from "march/ui";
import { Button } from "march/ui";

registerCommands([{ id: "doc.new", title: "New document", group: "Document", run: () => createDocument() }]);

function Header() {
  return <header>
    {/* Fetch the dialog when the pointer arrives, open it on click */}
    <Button variant="ghost" onPointerEnter={() => void preloadPalette()} on:click={openPalette}>
      Search…
    </Button>
  </header>;
}
```

## Common mistakes

- Calling it before the page has a `<body>`: the default palette is only mounted when `document.body` exists.
- Expecting it to toggle: it only opens. For a toggle write `paletteOpen() ? closePalette() : openPalette()`.
- Using it while your own `<CommandPalette shortcut={false} />` is not rendered yet: a second, default palette is
  mounted. Render the component once at the app root.
