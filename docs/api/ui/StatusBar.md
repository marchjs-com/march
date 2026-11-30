`StatusBar` is the thin strip along the bottom of an editor or a work-heavy app that tells you, at a glance, the state
of what you are working on: the git branch, the cursor position, "Saving…" / "Saved", the number of errors, the file
encoding. Some of those are plain text, some are small buttons (click the branch to switch it, click the error count to
open the problems list). Items sit at the start or at the end of the bar, carry a tone (info, success, warn, danger,
busy) shown by a coloured dot, and when the bar gets too narrow the least important items move into a "…" menu instead
of being cut off.

## When to use

- The status line of an editor, IDE-like tool, terminal or document app: **StatusBar**.
- A message the user must notice (an error, an update): **Alert** / **Notice** in the page, or a **toast**.
- A row of tool buttons at the top of a panel: **Toolbar** or the `actions` of a **PanelHeader**.
- The bar under a single panel with a status text and one or two buttons: `PanelHeader` with `as="footer"`.

## How it works

`items` is read through a computed value, so you can pass a plain array, a signal or an accessor. Items with
`side: "end"` go to the end group, all others to the start group, each in the order given. When the list itself changes
(an item added or removed), the bar redraws its items. Values that change often, such as the cursor position, should be
accessors inside an item (`` text: () => `Ln ${$line}` ``): then only that text updates.

An item becomes a **button** when it has `onSelect` or a `command`. With `command: "editor.format"` the item is bound
to a command registered with `command()` from `march/managers`: the text and icon default to the command's title and
icon, the tooltip shows its shortcut, it is disabled while the command is not enabled, and clicking runs it. A command item the person may not run (its
`can` check fails) is hidden, and it is not put in the "…" menu either. An item without either is plain text.

An item without an `icon` shows a small `StatusDot` in its tone colour; `"neutral"` items show no dot. A `"busy"` item's
dot blinks in the primary colour (`pulse={false}` keeps it still). Fitting: the bar measures every item, and when the
space runs out it hides the items with the lowest `priority` first and lists them in a "…" menu placed between the two
groups; plain-text items appear there disabled, buttons stay usable. Items marked `live` are read by screen readers when
their text changes, through a polite live region (the first value is not announced).

## Props

- `items` — the items (array, signal or accessor). Each item:
  - `id` — a unique string (required).
  - `text` — the text, a string or an accessor.
  - `icon` — an icon from `march/icons` (replaces the tone dot).
  - `side` — `"start"` (default) or `"end"` (follows the writing direction).
  - `tone` — `"neutral"` (default), `"info"`, `"success"`, `"warn"`, `"danger"` or `"busy"`; a value or accessor. A
    `danger` item's text is drawn in the danger colour too.
  - `title` — tooltip and accessible description.
  - `onSelect` — makes the item a button and runs on click.
  - `command` — a command id: makes the item a button bound to that command.
  - `priority` — higher stays in the bar longer when space is short (default `0`).
  - `live` — `true` announces text changes politely.
- `label` — accessible name of the bar, default "Status bar" (translated). Live.
- `moreLabel` — accessible name of the "…" menu button, default "More status". `moreIcon` — its icon.
- `overflow` — `false`: no "…" menu, every item stays in the bar (the bar then clips what does not fit).
- `dot` — `true` (default) the tone dot; `false` none; `(tone, item) => node` your own mark, where `tone` is an accessor.
- `pulse` — `false` stops the blinking of busy dots.
- `class` — extra classes on the root `.m-sbar`.

## Example

```tsx
import { StatusBar } from "march/ui";
import { gitBranch, alertTriangle } from "march/icons";

function EditorStatus(props: { pickBranch: () => void; showProblems: () => void }) {
  let $line = 1, $col = 1, $errors = 0, $saving = false;
  return <StatusBar label="Editor status" items={[
    { id: "branch", icon: gitBranch, text: "main", onSelect: props.pickBranch, title: "Switch branch", priority: 5 },
    // the tone and text follow the signals; only this item updates
    { id: "errors", icon: alertTriangle, text: () => String($errors), tone: () => ($errors ? "danger" : "neutral"),
      onSelect: props.showProblems, priority: 8 },
    { id: "pos", side: "end", text: () => `Ln ${$line}, Col ${$col}`, priority: 4 },
    // a busy dot while saving; screen readers hear "Saving…" then "Saved"
    { id: "save", side: "end", text: () => ($saving ? "Saving…" : "Saved"), tone: () => ($saving ? "busy" : "success"),
      live: true, priority: 9 },
    // runs the registered "editor.format" command; text, icon and shortcut come from it
    { id: "format", side: "end", command: "editor.format" },
  ]} />;
}
```

## Accessibility and keyboard

The bar is a `role="region"` named by `label`. Button items are real buttons, reachable with Tab and activated with
Enter or Space; their `title` becomes the tooltip and `aria-description`, and a command's shortcut is added to the
tooltip; a `title` or shortcut given later is followed too (no wrapper is added, and the hint stays silent while it is
empty). Text items are plain text and not focusable. Items moved to the "…" menu stay reachable through it. Tones are
never shown by colour alone: write the state in `text`.

## Common mistakes

- Rebuilding the whole `items` array to change one number: every item is redrawn. Use an accessor for `text` / `tone`.
- Relying on the dot colour to say "error": add the words to `text` (or an icon), colour alone is not read out.
- Marking every item `live`: screen readers then talk on every keystroke. Use it for save state or build results.
