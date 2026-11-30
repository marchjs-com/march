`openAccessibilityPanel()` opens the accessibility settings (`AccessibilitySettings`) in a small dialog. Use it behind a
button or menu item such as "Accessibility" in a header, a footer or a command palette, when the options should be one
click away from any page and not need a page of their own.

## When to use

- A link or command that opens the settings on top of whatever the person is doing: **`openAccessibilityPanel()`**.
- A permanent settings page: put `<AccessibilitySettings />` there instead.

## How it works

It calls `openDialog` with the settings form as content, a title "Accessibility" and size `"sm"`. The dialog has the
usual behaviour of March dialogs: focus moves into it and returns to the opener on close, Escape and the backdrop close
it. Its footer has a **Reset** button (ghost style) that restores the default preferences with `a11y.reset()` and
closes the dialog. Changes made in the form apply at once, so there is no Save button; closing keeps them.

The returned promise resolves when the dialog closes: with `undefined` after Reset, or with whatever the dialog
produces on a normal close. You do not need the value; await it only to run something after the dialog is gone.

## Parameters

None.

## Returns

`Promise<unknown>`, resolved when the dialog is closed.

## Example

```tsx
import { Button } from "march/ui";

// Load the panel only when it is asked for
const openPanel = async () => {
  const { openAccessibilityPanel } = await import("march/managers/accessibility/ui");
  await openAccessibilityPanel();
};

function FooterLinks() {
  return <Button variant="link" on:click={openPanel}>Accessibility</Button>;
}
```

## Common mistakes

- Importing it statically in the entry bundle: use a dynamic `import()` so Dialog and the controls load on demand.
- Expecting a "Save" result: the preferences are already saved by the time the dialog closes.
- Opening it twice in a row: each call stacks a new dialog; guard it if the trigger can be activated repeatedly.
