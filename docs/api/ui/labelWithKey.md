`labelWithKey(label, combo)` writes an action's name together with its keyboard shortcut, in the form people expect in a
tooltip: `"Save (Ctrl+S)"` on Windows and Linux, `"Save (⌘S)"` on a Mac. The shortcut is written with `formatKey`, so
`mod` becomes the right modifier for the platform and keys get their usual names (Esc, Enter, arrows). When there is no
shortcut it returns the label unchanged, so you can call it for every action without a branch.

## When to use

- The `title` or tooltip of a button or menu item whose action has a shortcut: **labelWithKey**. ActionButton does this
  itself for an action with `opts.key`.
- Only the shortcut, shown apart from the label (a `Kbd` in a menu row, a help dialog): **formatKey(combo)**.
- Registering the shortcut itself: **key(combo, fn)**; `labelWithKey` only writes text.

## How it works

`combo ? \`${label} (${formatKey(combo)})\` : label`. `formatKey` parses the combination and writes the modifiers as the
platform shows them: on a Mac as symbols in the order ⌃ ⌥ ⇧ ⌘ followed by the key with no separator (`⌘⇧Z`); elsewhere
as words joined with `+` (`Ctrl+Shift+Z`). The platform is read when the function is called (from the browser's
platform string), so it is a plain string, not a reactive value; call it again if the label changes.

## Parameters

- `label` — the action's visible name, already translated (`t\`Save\``).
- `combo` — the shortcut (`"mod+s"`, `"shift+?"`), or `null` / `undefined` / `""` when the action has none.

## Returns

The label followed by the formatted shortcut in parentheses, or the label alone.

## Example

```tsx
import { IconButton, labelWithKey, key } from "march/ui";
import { t } from "march";
import { save } from "march/icons";

function SaveButton(props: { onSave: () => void }) {
  // the same combination drives the shortcut and its hint, so they cannot drift apart
  const combo = "mod+s";
  key(combo, () => props.onSave(), { description: t`Save` });
  return <IconButton icon={save} label={t`Save`} title={labelWithKey(t`Save`, combo)} on:click={props.onSave} />;
}
```

## Common mistakes

- Writing the shortcut into the text by hand (`"Save (Ctrl+S)"`): Mac users see the wrong key. Pass the combination.
- Putting the shortcut into an accessible name: screen readers announce shortcuts through `aria-keyshortcuts`; keep
  `aria-label` to the plain label and use `labelWithKey` for the visible tooltip.
- Expecting the text to update by itself when the language changes: it is a string; build it inside a reactive
  expression (`title={labelWithKey(t\`Save\`, combo)}` in JSX is enough).
