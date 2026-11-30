`ButtonGroup` puts buttons that belong together side by side and tells assistive technology that they are one set.
Think of "Bold / Italic / Underline" in an editor, "Previous / Next" under a list, or "Export / Print / Share" above a
report. Visually it either keeps a small gap between the buttons (the default) or joins them into one strip with
shared borders (`attached`). Semantically it is a `<div role="group">` with an accessible name, so a screen reader says
"Text style, group" before the first button.

## When to use

- A few related actions shown together: **ButtonGroup**.
- Choosing exactly one option out of several (Day / Week / Month, List / Grid): **Segmented**. It is a radio group,
  announces the selection and moves with the arrow keys; a ButtonGroup of buttons does none of that.
- Many tools in a bar that must fit any width: **OverflowToolbar** (items that do not fit go into a "More" menu,
  arrow-key navigation, one Tab stop).
- Buttons at the bottom of a form or dialog: a plain row of `Button`s (or the dialog's footer) is enough; there is
  nothing to group for a screen reader.

## How it works

`ButtonGroup` runs once and returns one `<div>`. It has no state of its own and does not touch its children: the
buttons inside keep their own props, clicks and focus. It adds:

- `class="m-btn-group"`: an inline flex row that wraps when it is narrow, with the theme's `--m-space-2` gap.
- with `attached`, the class `m-btn-group-attached`: no gap, square inner corners, rounded outer ends and the borders
  of neighbours overlapping by one pixel so the strip shows one line between buttons. The corners use logical
  properties, so in a right-to-left page the rounded ends are still on the outside.
- `role="group"` and `aria-label` from `label` (no `aria-label` when `label` is not given).

The attached styling targets **direct `.m-btn` children**: `Button` (also with `href`) qualifies; an `IconButton`
(class `m-icon-btn`) or a Button wrapped in a `Tooltip` or another element does not get the joined corners.

## Props

- `label` — the accessible name of the group (a string or an accessor). Give one whenever the buttons' purpose is not
  obvious from their labels alone ("Text style", "Pagination").
- `attached` — `true` joins the buttons into one strip. Default `false`. Read once when the group is created.
- `class` — extra classes on the group's `<div>` (string, array or object; may be reactive).
- `children` — the buttons.

## Example

```tsx
import { ButtonGroup, Button } from "march/ui";
import { bold, italic, strikethrough, download } from "march/icons";

function FormatBar(props: { doc: { bold: boolean; italic: boolean; strike: boolean }; exportAs: (kind: "pdf" | "csv") => void }) {
  let $bold = props.doc.bold;
  let $italic = props.doc.italic;
  let $strike = props.doc.strike;
  return <div class="bar">
    {/* one strip of toggles; each Button carries its own aria-pressed */}
    <ButtonGroup label="Text style" attached>
      <Button icon={bold} pressed={$bold} on:click={() => { $bold = !$bold; }}>Bold</Button>
      <Button icon={italic} pressed={$italic} on:click={() => { $italic = !$italic; }}>Italic</Button>
      <Button icon={strikethrough} pressed={$strike} on:click={() => { $strike = !$strike; }}>Strike</Button>
    </ButtonGroup>
    {/* spaced group: separate actions that still belong together */}
    <ButtonGroup label="Export">
      <Button icon={download} on:click={() => props.exportAs("pdf")}>PDF</Button>
      <Button on:click={() => props.exportAs("csv")}>CSV</Button>
    </ButtonGroup>
  </div>;
}
```

## Accessibility and keyboard

The group is `role="group"` with `aria-label`, so the set is announced with its name. Keyboard behaviour is that of
the buttons inside: each one is its own Tab stop, activated with Enter or Space. ButtonGroup does not add arrow-key
navigation; when you need one Tab stop with arrows, use `OverflowToolbar` (or the roving-focus behaviour) or
`Segmented` for a single choice.

## Common mistakes

- Using it for a single choice and toggling `variant="primary"` on the "selected" button: screen readers do not hear
  which one is selected. Use `Segmented`.
- Putting `IconButton`s in an `attached` group and expecting a joined strip: only `.m-btn` children are joined. Use
  `Button` with an `icon` and an `aria-label`, or keep the group spaced.
- Leaving out `label` when the buttons are icon-only or generic ("1", "2", "3"): the group then has no name.
- Toggling `attached` with a signal: it is read once; render a different group instead.
