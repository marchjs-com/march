`accessibilityIcon` is the accessibility mark (a figure with open arms in a circle) the AccessibilityPanel's button
shows, as a March icon definition. Use it wherever you link to the accessibility settings yourself, so the entry point
looks the same everywhere.

## When to use

- Your own button or menu item that opens the panel: `<IconButton icon={accessibilityIcon} label="Accessibility" />`.
- The panel with your own trigger that should still carry the mark: `trigger={<Button icon={accessibilityIcon}>…</Button>}`.

## How it works

It is made with `defineIcon` from a circle and a few strokes on the 24 × 24 grid, so it takes the current text colour,
the icon size of the control it sits in and `aria-hidden` like every March icon. It has no meaning of its own for a
screen reader: name the control that carries it.

## Value

`IconDef` (the icon "accessibility").

## Example

```tsx
import { accessibilityIcon, openAccessibilityPanel } from "march/managers/accessibility/ui";
import { IconButton } from "march/ui";
import { t } from "march/i18n";

<IconButton icon={accessibilityIcon} label={t`Accessibility settings`} on:click={() => openAccessibilityPanel()} />
```

## Common mistakes

- Using it as the only content of a plain element without a name: give the button a `label`.
