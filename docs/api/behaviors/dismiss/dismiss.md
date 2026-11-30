`dismiss(el, options)` closes something light when the user presses outside it or hits Escape. Menus, popovers, pickers and
details panels all need this pair of rules, and each used to write its own; `dismiss` is the one home. It does not hide anything:
it only tells you, through `onDismiss`, that the user wants it gone, and you close it.

## When to use

- A popover, dropdown menu, date picker or any floating panel that should close on an outside click or Escape: **dismiss**.
- A modal dialog that blocks the page and traps focus: the `Dialog` component, which already does this.
- A swipe or a button that closes: handle those yourself; `dismiss` is only for outside presses and Escape.

## How it works

`el` is the element that counts as "inside": an element, a function that returns one (useful when it does not exist yet, or
changes) or `null` when only the `inside` list matters. `inside` adds more elements, or a function returning them: the
button that opens the panel, or a panel rendered elsewhere in the page (a portal). A press whose target is inside `el` or any
of those does nothing.

It listens on the document, in the capture phase. A press (`pointerdown` by default, so it runs before focus moves; with
`on: "click"` it waits for the click, which lets a tap that was only scrolling pass) outside calls
`onDismiss("outside", event)`. Escape calls `onDismiss("escape", event)` and also stops the key and prevents its default; because
this runs first, the innermost open thing closes before a dialog underneath sees the key. When several `dismiss` surfaces are
open, one Escape reaches only the newest of them; the next Escape closes the one below. Set `escape: false` to ignore Escape
(that surface then does not take part in the order).
Move focus back to the trigger yourself when the reason is `"escape"`.

It returns a function that stops listening. Inside a component it also stops with the owner, so you only call it to stop early,
for example when the panel closes.

## Example

```tsx
import { dismiss } from "march/behaviors/dismiss";
import { effect } from "march";

export function Menu() {
  let $open = false;
  let trigger: HTMLElement | undefined;
  let panel: HTMLElement | undefined;

  // listen only while the panel is open
  effect(() => {
    if (!$open) return;
    // the listener belongs to this effect and stops when it runs again (the panel closes)
    dismiss(() => panel, {
      inside: [trigger], // pressing the trigger toggles; it must not count as outside
      onDismiss: (reason) => {
        $open = false;
        if (reason === "escape") trigger?.focus();
      },
    });
  });

  return (
    <>
      <button ref={(el) => (trigger = el)} on:click={() => ($open = !$open)}>Menu</button>
      <If when={$open}><ul ref={(el) => (panel = el)}>…</ul></If>
    </>
  );
}
```

## Common mistakes

- Leaving the trigger out of `inside`: the press closes the panel on `pointerdown` and the click then opens it again.
- Starting `dismiss` while the panel is closed: every page press then calls `onDismiss`; start it when the panel opens.
- Expecting one Escape to close every open panel: it closes only the newest one; press again for the next. Start `dismiss` when a panel opens and stop it when it closes, so the order matches what is on screen.
