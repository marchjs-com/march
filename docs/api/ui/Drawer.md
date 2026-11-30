`Drawer` is a panel that slides in from an edge of the screen: a filter panel from the side, a details pane, a
navigation menu, or a bottom sheet on a phone. Like `Dialog`, you pass an `open` signal and set it back to `false` in
`onClose`; the drawer adds what a sheet needs on top of the dialog frame: four sides that follow the writing direction,
dragging toward the edge to close, resting heights ("snap points") for bottom sheets, a non-modal mode that leaves the
page usable, and an exit animation that plays before the panel leaves the document.

## When to use

- Secondary content or a form that should keep the page in view at the side (filters, an item's details, settings of
  the selected element): **Drawer** with `side="end"`.
- A phone-style sheet from the bottom, possibly at several heights (a map's place list, a music player): **Drawer**
  with `side="bottom"` and `snapPoints`.
- A panel that stays open while the person keeps working on the page (an inspector): `modal={false}`.
- Opened from a handler with a result to return: **openDrawer()**.
- A centred window for a focused task or decision: **Dialog**; a small panel attached to a button: **Popover**.

## How it works

Drawer runs once. It watches `open`: when it turns true the panel is built (inside a `Portal`, the `drawer` layer when
modal, `popover` when not) using the same frame as Dialog, so focus moves in, Tab is trapped (modal only), Escape
closes the topmost one and focus returns to the opener. When `open` turns false the drawer slides out (and the scrim
fades) first; only then is the panel removed and its owner disposed. If `open` turns true again during the exit, it
slides back instead.

Movement runs on March's motion engine and only changes `transform`, so it is smooth on phones; with reduced motion
the panel simply appears. A drag works with touch, pen and mouse: on release the panel goes to the nearest resting
point, taking the release speed into account (a quick flick closes it). A drag that starts on a button, link or field
is left to that control; a drag on scrolling content scrolls it first, and moves the sheet only once the content is at
its edge.

`side`, `size`, `modal` and `snapPoints` are read when the drawer opens. `title`, `dismissable` and `snap` stay live.
Children are created on every opening, as with Dialog.

## Props

- `open` — boolean or signal / accessor; shown while truthy. Closing animates out first.
- `onClose` — called on Escape, a click on the scrim, the × or a drag past the edge. Set your signal to `false` here.
  If you keep `open` true, a drag-closed panel slides back.
- `side` — `"end"` (default), `"start"`, `"top"` or `"bottom"`. Start / end follow the writing direction (end is
  the right edge in English, the left in Arabic); `"left"` / `"right"` are aliases of start / end.
- `size` — without snap points: `"sm"`, `"md"` (default), `"lg"`, `"full"`. Side sheets: width 20rem / 30rem / 44rem /
  full screen. Top and bottom sheets: as tall as their content, at most 30vh / 92vh / 70vh / 100vh; beyond that the
  body scrolls while the handle and head stay.
- `snapPoints` — resting sizes: fractions of the screen (`0.4`) or pixels (`320`). The largest sets the panel size,
  cut down to the content's height, so a short sheet never grows past its content.
- `snap` — index into `snapPoints` (default `0`, the first listed point); pass a signal to move it from code.
  `onSnap(index)` is called when the panel settles at another point.
- `modal` — `true` (default): scrim, scroll lock, focus trap, `aria-modal`. `false`: none of these; the page stays usable.
- `dragToClose` — `true` (default): dragging toward the edge closes it. It needs `dismissable`.
- `dismissable` — `false`: Escape, the scrim, the × and dragging do not close it.
- `handle` — the grab bar, `true` by default on top / bottom sheets and with snap points. With snap points it is a
  button that steps through the points. Without it the head can still be dragged. `handleLabel` names that button
  (default "Resize panel").
- `motion` — `true` (default: 300 ms in, 220 ms out, `easeOutCubic`), `false` (appears and leaves at once), or
  `{ duration, exit, easing }` with milliseconds and a motion engine easing name such as `"easeOutBack"`.
- `title`, `label`, `footer`, `closeButton`, `closeLabel`, `class` — as in Dialog.
- `target` — where it opens: the nearest `<OverlayScope>` (default), `"page"`, or a scope element.

## Events

`onClose()` and `onSnap(index)`.

## Example

```tsx
import { For } from "march";
import { Drawer, Button, Toggle } from "march/ui";

function MapPlaces(props: { places: () => string[] }) {
  let $filters = false;
  let $sheet = 0;
  let $openNow = false;
  return <>
    <Button on:click={() => { $filters = true; }}>Filters</Button>
    {/* side panel with a footer; the page behind is locked while it is open */}
    <Drawer open={$filters} onClose={() => { $filters = false; }} title="Filters" size="sm"
      footer={<Button variant="primary" on:click={() => { $filters = false; }}>Show results</Button>}>
      <Toggle bind:value={$openNow} label="Open now" />
    </Drawer>
    {/* a non-modal bottom sheet with two heights; it cannot be dragged away */}
    <Drawer open={true} side="bottom" modal={false} dismissable={false} snapPoints={[0.25, 0.85]}
      snap={$sheet} onSnap={(i) => { $sheet = i; }} label="Places">
      <ul class="places">
        <For each={props.places}>{(name) => <li>{name()}</li>}</For>
      </ul>
    </Drawer>
  </>;
}
```

## Accessibility and keyboard

The panel is `role="dialog"`, named by `title` or `label`, with `aria-modal` only when modal. Focus moves in when it
opens and returns to the opener when it closes; Escape closes the topmost one. With snap points the grab handle is a
button: Enter or Space steps to the next point, so every size is reachable without a pointer. The × is a labelled
button. The page is scroll-locked only while a modal drawer is open.

## Common mistakes

- Changing `side` or `size` while it is open and expecting the panel to move: they are read when it opens.
- Setting `dragToClose` but `dismissable={false}`: dragging cannot close a drawer that cannot be dismissed.
- Expecting state inside the drawer to survive closing: the content is rebuilt on every opening.
- Using a bottom sheet with snap points for a short confirmation: a `Dialog` (which becomes a bottom sheet on phones
  by itself) or `confirm()` is simpler.
