`ShortcutHelp` is the list of keyboard shortcuts the app has, grouped under headings, each row showing the description
and the keys as key caps. It is what the `?` dialog of `ShortcutHints` displays, and you can place it yourself on a
help page, in a settings screen or in a side panel.

## When to use

- A "Keyboard shortcuts" section in your own page: **`<ShortcutHelp />`**.
- The automatic dialog opened with `?`: mount `<ShortcutHints />` instead; it uses this component inside.
- A completely custom layout: read `shortcutHints.entries()` yourself (reactive) and draw it your way.

## How it works

The component returns a function, so it re-renders when `shortcutHints.entries()` changes. Entries come from two
registries: bindings made with `hotkeys.bind(...)` that have a description, and the shortcuts declared with `key()` in
`march/ui`. Entries with the same combo and description are shown once.

- Rows are grouped by `group` (the label given at bind time); entries with none go under "Other". Group order follows
  first appearance.
- A row shows the description on one side and one `Kbd` per key chord on the other (a combo such as "g i" is two
  chords, each drawn as its own key cap, formatted for the platform).
- An entry that is not active right now (another scope, or blocked by a modal dialog) is dimmed with
  `data-inactive` and a tooltip "Not available here", so the list stays complete without lying about what works.
- With no described shortcuts it shows "No shortcuts yet."

Texts go through `t()`; a Turkish catalogue is registered.

## Parameters

None.

## Returns

A reactive block: `<div class="m-shortcut-help">` with one `<section class="m-shortcut-group">` per group (or a
`<p class="m-muted">` when empty).

## Example

```tsx
import { lazy } from "march/lazy";
import { hotkeys } from "march/managers/hotkey";

hotkeys.bind("mod+s", () => save(), { description: "Save", group: "File" });
hotkeys.bind("mod+k", () => openPalette(), { description: "Command palette", group: "General" });

const ShortcutHelp = lazy(() => import("march/managers/shortcut-hint/ui").then((m) => m.ShortcutHelp));

function HelpPage() {
  return (
    <article>
      <h1>Help</h1>
      <h2>Keyboard shortcuts</h2>
      <ShortcutHelp />
    </article>
  );
}
```

## Common mistakes

- Binding a hotkey without `description`: it is not listed. Give every shortcut a description and a group.
- Expecting it to open a dialog: it is only the list; `ShortcutHints` (or `shortcutHints.openHelp()`) opens the dialog.
