`place(anchor, panel, placement, gap)` works out where a floating panel (a menu, a dropdown, a tooltip, a popover)
should sit next to the element that opened it, and returns the `top` and `left` to put it there. It also does the
fiddly parts: flipping to the other side when there is no room, and keeping the panel inside the visible window. The
menus, tooltips and popovers of March are positioned with it; you use it when you build a floating panel of your own.

## When to use

- Positioning your own floating element relative to a trigger.
- A ready-made floating panel in a Portal that is placed, flipped, closed on outside press and Escape for you:
  `floating()` from the same module, or the **Popover**, **Menu** and **Tooltip** components. They call `place`.
- A panel that follows the caret or a selection: pass a `virtualAnchor` as the `anchor`.
- Showing something inline, in the flow of the page: ordinary CSS; `place` is for fixed-position overlays.

## How it works

It measures the anchor (`getBoundingClientRect`) and the panel (its laid-out size, not a scaled one from an entrance
animation) and computes a **fixed** position in viewport pixels.

- `placement` is `side-align`: `bottom-start` (below, left edges aligned), `bottom-end`, `top-start`, `top-end`, or
  just `top` / `bottom` (centred). `right-start` and `left-start` put the panel beside the anchor with its top level
  with the anchor's (sub-menus, vertical toolbars).
- **Flip**: a panel meant for below goes above when it would run off the bottom and there is room above; a top panel
  goes below the same way. Side panels switch sides when they would leave the window.
- **Clamp**: the final `left` keeps the panel at least 8 px inside the window edges.
- `min-width` is the anchor's width for `-start` and `-end` placements, so a dropdown is never narrower than its
  button; centred and side placements return `null` there.
- Inside an `OverlayScope` (a preview or a panel with its own box) the position is relative to that box and the panel
  stays in it.
- The window box is the visible area without a classic scrollbar.

The function is pure measurement: it does not move anything. Apply the result as a style.

## Parameters

- `anchor` — the element (or a virtual anchor) to place against.
- `panel` — the floating element, already in the DOM so it can be measured. If `null` or not measurable, its size is
  taken as zero.
- `placement` — one of the values above; default `"bottom-start"`.
- `gap` — pixels between anchor and panel (default 6).

## Returns

`{ top: string, left: string, "min-width"?: string | null }`: CSS values in `px`. Use them as a style object. With CSP
that forbids inline style attributes, set them through the style object (CSSOM), not as text.

## Example

```tsx
import { place } from "march/ui";

function HelpTip(props: { text: string }) {
  let $open = false;
  let trigger!: HTMLElement, tip!: HTMLElement;
  const show = () => {
    $open = true;
    // measure after the panel is in the DOM
    requestAnimationFrame(() => Object.assign(tip.style, { position: "fixed", ...place(trigger, tip, "top") }));
  };
  return <span>
    <button ref={trigger} type="button" on:mouseenter={show} on:mouseleave={() => { $open = false; }}>?</button>
    <If when={$open}><div ref={tip} role="tooltip" class="tip">{props.text}</div></If>
  </span>;
}
```

## Common mistakes

- Calling it before the panel is in the DOM (or while it is `display: none`): its size is zero and the flip is wrong.
  Place after it renders, and again on resize and scroll.
- Using `position: absolute` for the result: the numbers are viewport coordinates and need `position: fixed`.
- Expecting it to update itself: it returns numbers once; re-run it when the anchor or window changes.
