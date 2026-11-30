`focus` is the app's one place for keyboard focus. It keeps focus inside a dialog while it is open, puts focus back where it
was when the dialog closes, knows whether the person is using a keyboard (so focus rings show only then), and turns a
toolbar or list into a single Tab stop that you move through with the arrow keys. Dialogs, drawers, menus and the
command palette in March all use it, and you can use it for your own overlays.

## When to use

- A custom overlay that must hold focus: `focus.trap(el)`.
- Return to the previous element after something closes: `focus.remember()`.
- A toolbar, list or grid with arrow-key navigation: `focus.roving(container)` (or `focus:roving` in markup).
- Show a focus ring only for keyboard users: read `focus.visible()` or style `html[data-m-focus-visible]`.
- If you only open a `Dialog` or `Drawer`, they already trap and restore focus for you.

## How it works

`focus` is a thin object; each call goes to the single instance of the focus manager, created on first use. The instance
listens on `document` (capture) for `keydown`, `pointerdown`, `mousedown` and `focusin`.

- **Modality.** A keydown without Ctrl, Meta or Alt switches to `"keyboard"`; a mouse or pointer press switches back to
  `"pointer"`. `visible()` is `modality() === "keyboard"`. While it is keyboard, the attribute `data-m-focus-visible` is
  written on `<html>` (turn off with `configureFocus({ markRoot: false })`).
- **Traps stack.** `trap(el)` focuses `opts.initial`, else the first `[data-autofocus]` / focusable inside, else the
  container itself (it gets `tabindex="-1"` if it has nothing focusable). Only the newest trap is active: Tab and
  Shift+Tab cycle within it, and focus that escapes (a click outside, a script) is pulled back unless `contain: false`.
  `release()` removes the trap and, if `restore` is not `false` and this was the top trap, focuses the element that was
  focused before. Inside a component the trap is released automatically with its owner.
- **Roving tabindex.** `roving(container, { orientation })` makes only the active item tabbable and moves with the arrow
  keys; it is released with the owner.

## API

- `trap(el, { initial?, restore?, contain? })` → `release()`. `trapped()` is true while any trap is active.
- `remember()` → a function that focuses the remembered element again, if it is still in the page.
- `focusIn(el)` — focus the first focusable inside `el`.
- `visible()`, `modality()`, `active()` — reactive; `active()` is the focused element.
- `roving(container, opts?)` → `stop()`.
- Markup: `<div focus:trap>` traps while mounted (`focus:trap={false}` skips it); `<ul focus:roving="horizontal">`
  (`"vertical"` default, or `"both"`).

## Example

```tsx
import { focus } from "march/managers";

// markup: the attribute traps focus while the element is mounted and gives it back when it goes away
export function Sheet(props: { open: () => boolean; close: () => void; children?: unknown }) {
  return (
    <If when={props.open}>
      <div role="dialog" aria-modal="true" focus:trap on:keydown={(e: KeyboardEvent) => e.key === "Escape" && props.close()}>
        {props.children}
      </div>
    </If>
  );
}

// code: the same for an element you already hold, released by hand
export function openPanel(panel: HTMLElement): () => void {
  const release = focus.trap(panel, { initial: panel.querySelector("input") });
  return release; // call it when the panel closes
}
```

## Common mistakes

- Trapping an element that is not in the page yet: it must be connected so it can take focus (the `focus:trap` attribute
  waits a microtask for that).
- Forgetting to call `release()` outside a component (no owner): the trap stays and blocks Tab everywhere else.
- Two overlays both trapping and the lower one expecting Tab: only the newest trap is active.
