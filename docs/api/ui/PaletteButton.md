`PaletteButton` is a button that looks like a search field ("Search…" with a magnifier on the left and the shortcut
"Ctrl K" or "⌘K" on the right) and opens the command palette when pressed. It is the visible entry point to the palette:
many people never discover a hidden shortcut, so you put this in a header or sidebar and the shortcut becomes a hint on
it.

## When to use

- A header or sidebar needs a visible "search / go to anything" control that opens the palette. Pair it with one
  `<CommandPalette />` rendered once in the app.
- A compact version: `kbd={false}` hides the shortcut. For an icon-only trigger use an
  `IconButton` that calls `openPalette()`.
- If you only need a plain button that opens it, any `Button` with `on:click={openPalette}` works too; `PaletteButton`
  adds the search look, the hint and the preloading.

## How it works

It renders a native `<button type="button">` with class `m-pal-trigger`. Pressing it calls `openPalette()` (which mounts
a default palette if you did not render one). Hovering it or focusing it calls `preloadPalette()`, so the dialog code
is usually already there at the moment of the click. The hint shows the shortcut with `Kbd`; it is decorative
(`aria-hidden`) and the button announces the shortcut through `aria-keyshortcuts="Control+K Meta+K"`.

The label is one line; a long text is cut with an ellipsis and scrolls with `OverflowText`.

## Props

- `label` — the text. Default "Search…" (translated). Accepts a getter.
- `shortcut` — the shortcut written in the hint, e.g. `"mod+k"` (default), shown as Ctrl K or ⌘K by platform. It only
  changes the display: set the same value as the `shortcut` prop of `<CommandPalette />` or the hint lies.
- `icon` — the icon before the label: default the search icon, `false` for none, or an icon object from `march/icons`,
  text or a node.
- `kbd` — `false` hides the shortcut hint. Default `true`.
- `class` — extra classes on the button.

## Example

```tsx
import { PaletteButton, CommandPalette, registerPages } from "march/ui";
import { command } from "march/icons";

registerPages([{ id: "settings", title: "Settings", href: "/settings", group: "Account" }]);

function Shell(props: { children: unknown }) {
  return <>
    <header class="topbar">
      <PaletteButton label="Search pages and actions…" />
      {/* a version with another icon and no shortcut hint, for a narrow bar */}
      <PaletteButton label="Go to…" icon={command} kbd={false} />
    </header>
    {props.children}
    {/* the dialog; rendered once for the whole app */}
    <CommandPalette placeholder="Search pages and actions…" />
  </>;
}
```

## Accessibility and keyboard

A real button: Tab focuses it, Enter or Space opens the palette. Its accessible name is the label; the key hint is
hidden from screen readers but `aria-keyshortcuts` announces the combination.

## Common mistakes

- Setting `shortcut="mod+p"` here but leaving the palette on its default `"mod+k"`: the hint shows a key that does
  nothing.
- Rendering it without any `<CommandPalette />`: it still works (a default palette is mounted on the first press), but
  your `ask`, `labels` and `commands` are not used.
