`shortcuts()` returns the list of keyboard shortcuts the app has registered **with a description**, ready to show in a
"Keyboard shortcuts" help dialog. Shortcuts are registered with `key(combo, handler, { description })`; this function is
the other half: it reads them back, with a printable label for each (`Ctrl+K` on Windows and Linux, `⌘K` on macOS).

## When to use

- A help dialog or a `?` cheat sheet listing everything the user can press: **shortcuts()**.
- Registering a shortcut: `key("mod+k", open, { description: "Search" })`.
- Showing one key next to a button: `formatKey("mod+s")` or `labelWithKey("Save", "mod+s")`.
- Listing commands that also appear in the palette: the palette reads `registerCommands`, not this list.

## How it works

`key()` keeps every registered shortcut in a reactive list (and removes it again when its owner is disposed or when you
call the function `key` returned). `shortcuts()` reads that list inside the caller's reactive scope, so an effect, computed
value or `<For each={shortcuts}>` that uses it **updates when a shortcut is added or removed**; a page that registers its
own shortcuts while it is open will show them in the dialog while it is open.

Only entries with a `description` are included; a shortcut registered without one is still active but hidden from the
list. Each item is `{ combo, label, description, group }`:

- `combo` — the string you registered (`"mod+k"`);
- `label` — the same key formatted for this platform (`"⌘K"` on macOS, `"Ctrl+K"` elsewhere);
- `description` — the text; if you registered a function it is called now, so a translated or state-dependent description
  is current;
- `group` — the `group` option, or `null`, for sectioning the list ("Navigation", "Editing").

The order is registration order.

## Returns

An array of `ShortcutInfo` objects (a new array on every call).

## Example

```tsx
import { key, shortcuts } from "march/ui";
import { t } from "march/i18n";

// registered anywhere, for example in the app shell or in the page that owns the action
key("mod+k", () => openSearch(), { description: () => t`Search`, group: "Navigation" });
key("g", () => goHome(), { description: "Go to home", group: "Navigation" });
key("mod+s", () => save(), { description: "Save", group: "Editing" });

export function ShortcutHelp() {
  return <dl class="shortcut-help">
    <For each={shortcuts}>
      {(s) => <div>
        <dt><kbd>{s().label}</kbd></dt>
        <dd>{s().description}</dd>
      </div>}
    </For>
  </dl>;
}
```

## Common mistakes

- Forgetting `description`: the shortcut works but never shows in the list.
- Reading `shortcuts()` once outside a reactive place (module level): the snapshot never changes; read it in JSX or an
  effect.
- Expecting sequences (`"g u"`) or chords with unknown names: `key` supports single chords only.
- Registering the same combo twice: the newest one runs (newest first), but both are listed.
