`rovingFocus(container, options)` makes a group of controls (a toolbar, a tab strip, a list of buttons, a radio group)
behave as **one** stop in the Tab order. Tab enters the group once, the arrow keys move between its items, and Tab
leaves it again. Without this, a toolbar with twelve buttons costs a keyboard user twelve Tab presses to get past it.
This technique is called a roving tabindex, and it is what the platform's accessibility guidelines recommend for
toolbars, tabs, menus and similar widgets.

## When to use

- A row or column of buttons, tabs or other real focusable items where focus moves with the arrows: **rovingFocus()**.
- A text field that keeps focus while an option list is highlighted (a combobox, a command palette): **listNav()**,
  which does not move real focus.
- Grids and trees that move a cursor: `moveCursor()` for the index maths.

## How it works

On the call it picks the active item, the one that already has `tabindex="0"`, otherwise the first, and sets
`tabindex="0"` on it and `-1` on every other item. Then it listens on the container:

- `keydown`: the arrow keys of the chosen `orientation` move focus to the previous or next item, Home and End go to the
  first and last. The new item becomes the only one with `tabindex="0"` and `onMove(el)` is called.
- `focusin`: when an item gets focus another way (a mouse click, a script), it becomes the active one.

Options:

- `orientation` — `"vertical"` (default: ArrowUp / ArrowDown), `"horizontal"` (ArrowLeft / ArrowRight) or `"both"`
  (all four arrows move). In right-to-left text the horizontal arrows swap so "next" is still visually forward.
- `wrap` — past the last item go to the first and back (default true). `false` stops at the ends.
- `selector` — which children take part. Default: buttons, inputs, selects, textareas, links with `href`, and anything
  with `tabindex` or `data-roving`. Disabled items and items inside `[hidden]` are skipped; items already parked with
  `tabindex="-1"` take part.
- `onMove(el)` — the newly active item (select it, scroll it into view).

The function returns `stop`, which removes the two listeners. The items are looked up at each key press, so items added
later are found. An item added after the call keeps its own `tabindex` (a button stays a Tab stop) until the next key press or focus
re-marks the group.

## Example

```tsx
import { rovingFocus } from "march/behaviors/roving-focus";

function Toolbar() {
  return <div
    role="toolbar"
    aria-label="Text formatting"
    use:rovingFocus={[rovingFocus, { orientation: "horizontal", onMove: (el) => console.log("focus on", el.textContent) }]}
  >
    <button>Bold</button>
    <button>Italic</button>
    <button disabled>Underline</button>   {/* skipped: disabled */}
    <button>Link</button>
  </div>;
}
```

## Common mistakes

- Setting `tabindex` on the items yourself afterwards: the behavior owns it.
- Using it for a list where focus must stay in a text field: use `listNav()`.
- Forgetting the container's role (`toolbar`, `tablist`, `radiogroup`): the keys work, but screen readers get no
  context.
