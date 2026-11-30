`Window` draws a desktop-style window inside an area of your page: a frame with a title bar and a body that the user
can move by its title bar, resize from any edge or corner, dock to one half of the area by dropping it on an edge,
fill the whole area, fold down to its title bar, and close. It is meant for tools that work like a desktop: a notes
window over a dashboard, a terminal next to an editor, a chat window, several floating inspectors. Three looks are
built in: `"hadi"` (default), `"mac"` (traffic-light buttons) and `"windows"` (square buttons, red close).

## When to use

- Floating panels the user arranges freely inside one area: **Window**.
- A modal question or form that must be answered before going on: **Dialog** (it blocks the page; a Window does not).
- A panel that slides in from a side: a drawer (`openDrawer`).
- Fixed panes the user only resizes: **Splitter** or **DockLayout**.
- A terminal in a window: **TerminalWindow** from `march/composite`, which is a Terminal inside a Window.

## How it works

The window is a `<section class="m-win">` positioned absolutely in its **area**: the nearest positioned ancestor
(give the container `position: relative` and a size). Its place and size (`x`, `y`, `width`, `height`, in px) live in
an internal signal and are written as CSS variables. Geometry is logical: `x` is measured from the inline start, so
in a right-to-left page the window mirrors. On the first layout the window is placed (centred by default, 32 × 20 rem)
and then watched: when the area shrinks, the window moves and shrinks so that at least its title bar stays inside.

The state is one of `"normal"` (floating at its own place and size), `"maximized"` (fills the area), `"start"` /
`"end"` (left / right half in LTR), `"bottom"` (lower half) or `"minimized"` (folded to its title bar at the bottom of
the area, body hidden). Only the state changes when it fills or docks; the floating geometry is kept, so "Restore" brings
it back exactly. Dragging a filled or docked window by its bar puts it back to its own size under the pointer.

Moving: drag the title bar. While dragging near an edge of the area (18 px) a tinted preview shows where it would dock;
dropping there sets the state (top edge = fill). Resizing uses a `ResizeHandle` grip on each edge and corner, only
while the window is `normal`. Clicking or focusing anything in a window brings it to the front (a shared z-index
counter). `persist="notes"` saves place, size and state to `localStorage` under `m.win.notes` after every move, resize
and state change, and restores them on the next visit.

Closing: without an `open` prop, the close button hides the window (it stays in the DOM, hidden) and calls `onClose`.
With `open`, the window shows while `open` is true and the close button only calls `onClose`; you set your signal to
false.

## Props

- `title` — the title text (live); it also names the window for screen readers. `icon` — an icon before it.
- `chrome` — `"hadi"` (default), `"mac"` or `"windows"`. Live.
- `x`, `y`, `width`, `height` — starting place and size in px. Default 32 × 20 rem, centred in the area.
- `minWidth`, `minHeight` — smallest size while resizing, default 220 × 120 px.
- `state` — the starting state, or an accessor to drive it from outside. A state saved with `persist` wins over the
  starting value; later changes of a live `state` still apply. `onStateChange(state)` — called when the user (or the
  API) changes the state.
- `open` — shown while true (live). `onClose()` — the close button was pressed.
- `minimizable`, `maximizable`, `closable` — `false` hides that button. `maximizable={false}` also stops the double
  click and the Enter key on the bar from filling.
- `movable` — `false` fixes the place (drag and arrow keys do nothing; buttons still work).
- `resizable` — `false` removes the resize grips and Shift + arrow resizing.
- `snap` — `false` turns docking on drop off.
- `persist` — a key part for `localStorage`.
- `labels` — your own texts: `{ close, minimize, restore, maximize, move, moveHint }` (defaults are translated).
- `icons` — your own button icons: `{ close, minimize, maximize, restore }`, each an icon, a text or a node.
- `color` — a colour token for the accent of the frame: title icon, button hover, dock preview.
- `stripe` — `false` removes the brand stripe of the "hadi" look.
- `animated` — `false`: place and size change at once, without a transition.
- `class` — extra classes on `.m-win`. Parts: `.m-win-bar`, `.m-win-title`, `.m-win-buttons`, `.m-win-btn`
  (`.m-win-close`, `.m-win-min`, `.m-win-max`), `.m-win-body`, `.m-win-snap`.
- `ref` — receives the window's API: `state()`, `set(state)`, `restore()`, `close()`, `focus()` (front + focus bar).
- `children` — the body.

## Events

`onStateChange(state)` and `onClose()`. `ref` gives the API for opening, filling or focusing from code.

## Example

```tsx
import { If } from "march";
import { Window, Button, type WindowApi } from "march/ui";

function Desk(props: { notes: unknown; chat: unknown }) {
  let $chatOpen = true;
  let notes: WindowApi | undefined;
  return <div class="desk" style={{ position: "relative", height: "600px" }}>
    <Button on:click={() => notes?.focus()}>Show notes</Button>
    {/* place, size and state come back after a reload */}
    <Window title="Notes" chrome="mac" persist="notes" x={24} y={48} width={360} height={280} ref={(api) => { notes = api; }}>
      {props.notes}
    </Window>
    {/* controlled visibility: the close button sets the signal to false */}
    <Window title="Chat" open={$chatOpen} onClose={() => { $chatOpen = false; }} minimizable={false} snap={false}>
      {props.chat}
    </Window>
    <If when={!$chatOpen}><Button on:click={() => { $chatOpen = true; }}>Open chat</Button></If>
  </div>;
}
```

## Accessibility and keyboard

The window is a `<section>` labelled by its title (`aria-labelledby`). The title bar is focusable (`role="toolbar"`,
named "Move window", with a description of its keys). On the focused bar: arrows move the window by 16 px (Alt: 1 px),
Shift + arrows resize it, Enter fills the area or restores (not when `maximizable={false}`), Escape restores a filled, docked or folded window. Every
button has a name that follows the state ("Fill the area" / "Restore", "Minimize" / "Restore"). The system's reduced
motion setting shortens the transitions.

## Common mistakes

- No positioned container: the window is placed in some outer element (or the page). Give the area
  `position: relative` and a height.
- Passing `open` and never setting it to false in `onClose`: the close button then appears to do nothing.
- Expecting a closed window (without `open`) to be removed: it is only hidden; render it inside `<If>` to remove it.
- Using both `persist` and `state`: a saved state wins over the `state` prop at start (so the person's last layout
  returns); later changes of a live `state` accessor still apply.
