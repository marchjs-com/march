`Tooltip` shows a short text hint in a small bubble next to the element it wraps: what an icon button does, the full
date behind "3 days ago", why an action is unavailable. The bubble appears when the pointer rests on the element
(after a short delay) and when the element receives focus, and hides when the pointer leaves, focus moves away or
Escape is pressed. While it is shown the element is linked to it with `aria-describedby`, so screen readers read the
hint as the element's description.

## When to use

- A hint on an element that you render as the child: **Tooltip**.
- The same hint on an element without adding a wrapper: the common prop **`m:tip="Copy link"`** (works on every
  element and component; it uses the same bubble).
- An icon-only button: give it a real name with `IconButton`'s `label` first; a tooltip only adds a visible hint.
- Content with links, buttons or more than a sentence: a **Popover**. A tooltip never holds interactive content and
  cannot be reached with the pointer.

## How it works

Tooltip runs once and returns two parts: a `<span class="m-tip-anchor">` (inline-flex) around your children, and an
accessor that renders the bubble while it is shown. The listeners sit on that span, so hovering or focusing anything
inside it counts. Pointer enter starts a `delay` timer; focus shows the bubble at once; pointer leave, blur and Escape
hide it and cancel a pending timer. The bubble is placed by the shared floating engine in the `tooltip` layer, on the
preferred side, flipping when there is no room.

`aria-describedby` is written on the **first element inside** the span (your button), and only while the bubble is
shown; ids already in that attribute (a field's help or error text) are kept. `text` and `disabled` stay live;
`placement`, `color`, `motion` and `class` are read each time it appears.

## Props

- `text` — the hint, a string or accessor. Required. Keep it short: one phrase.
- `placement` — preferred side: `"top"` (default), `"bottom"`, `"top-start"`, `"top-end"`, `"bottom-start"`,
  `"bottom-end"`, `"right-start"`, `"left-start"`.
- `delay` — milliseconds the pointer must rest before it shows. Default `300`. Focus ignores it.
- `disabled` — `true` (or a signal that becomes true): it never shows, and the wrapped element works as before.
- `motion` — entrance: `"scale"` (default), `"fade"`, `"none"`.
- `color` — a theme colour token for the bubble (default: the inverse surface, dark on a light theme).
- `class` — extra classes on the bubble (`.m-tooltip`).
- `children` — the element the hint belongs to. Give one element, so `aria-describedby` lands on it.

## Example

```tsx
import { Tooltip, IconButton, Button } from "march/ui";
import { link, trash } from "march/icons";

function FileActions(props: { copy: () => void; remove: () => void; touch: boolean }) {
  return <div class="file-actions">
    {/* the IconButton keeps its own accessible name; the tooltip adds the visible hint */}
    <Tooltip text="Copy link"><IconButton icon={link} label="Copy link" on:click={props.copy} /></Tooltip>
    {/* a longer explanation; switched off on touch screens, where the page shows it as text instead */}
    <Tooltip text="Moves the file to the trash for 30 days" disabled={props.touch} placement="bottom">
      <Button variant="danger" icon={trash} on:click={props.remove}>Delete</Button>
    </Tooltip>
  </div>;
}
```

## Accessibility and keyboard

The bubble has `role="tooltip"`, and the wrapped element gets `aria-describedby` pointing to it while it is visible.
Keyboard focus shows it at once and Escape hides it without moving focus. It ignores pointer events, so it never
covers what the person clicks next.

## Common mistakes

- Using the tooltip as the only name of an icon button: the hint is a description, not a name. Give the button a
  `label` / `aria-label`.
- Wrapping several elements: the description goes to the first one only.
- Putting important information only in a tooltip: touch screens have no hover. Show it in the page too.
- Wrapping a plain element just for a hint: `m:tip` does the same without the extra span.
