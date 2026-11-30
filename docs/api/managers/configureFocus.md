`configureFocus` sets the one option of the focus manager. The manager (`focus`) knows where keyboard focus is and
where it should go back to: it traps Tab inside a dialog, restores focus when the dialog closes, tells whether the
person is using a keyboard (so focus rings can show), and gives toolbars and lists a single Tab stop with arrow-key
movement.

## When to use

- You want to stop March from writing `data-m-focus-visible` on `<html>` because your own CSS or script manages the
  focus-ring attribute.
- For everything else (traps, restore, roving) you do not configure anything; use `focus.trap()`, `focus.remember()`
  and `focus.roving()`, or the `focus:trap` and `focus:roving` attributes.

## How it works

`configureFocus(config)` merges the options and disposes the live manager: its document listeners are removed, the
trap stack is emptied and `data-m-focus-visible` is taken off `<html>`. The next use of `focus` starts a fresh
instance. `focus` is a thin object that always forwards to the current instance, so the variable you imported stays
valid after a reconfigure. Configure at start-up, before any trap is opened: open traps are dropped.

## Parameters

- `config.markRoot` — `true` (default): while the last input was the keyboard, `<html>` carries the attribute
  `data-m-focus-visible`, which March's stylesheets use to draw focus rings only for keyboard users. `false`: the
  attribute is never written; `focus.visible()` and `focus.modality()` still work.

## Returns

Nothing (`void`).

## Example

```ts
import { configureFocus, focus } from "march/managers";

// Our design system styles :focus-visible itself
configureFocus({ markRoot: false });

// Still available as a signal
const keyboardUser = () => focus.visible();
```

## Common mistakes

- Reconfiguring while a dialog is open: its trap is released and focus is not restored.
- Turning off `markRoot` and expecting March's focus rings to stay: they key off that attribute.
