`frame(options)` builds the bare dialog frame, the scrim (`.m-overlay`) with the panel inside it, and wires the
behaviour every March dialog shares. It is the building block under `<Dialog>`, `<Drawer>`, `openDialog()` and the
ready-made dialogs, exported for component authors who need a new kind of modal surface (a lightbox, a full-screen
wizard shell) with the same focus and Escape rules. In app code use `<Dialog>`, `<Drawer>` or `openDialog()` instead:
they also place the frame in the dialog layer and manage its lifetime.

## How it works

`frame` must run inside a reactive owner (a component, `createRoot`, an `<If>` branch). When it runs it:

- remembers the focused element, pushes an entry on the shared Escape stack (so `closeAll()` and `openDialogs()` see
  it) and, when modal, adds `m-scroll-lock` to `<html>`;
- renders the panel with `role` (default `"dialog"`), `aria-modal` when modal, `aria-labelledby` to the title or
  `aria-label` from `label`, a head bar (title + ×) when `title` is given, the body and an optional footer bar;
- traps Tab inside the panel when modal, calls `onClose` on Escape (topmost only), on the × and on a click that starts
  and ends on the scrim, as long as `dismissable` is not `false`;
- focuses `[data-autofocus]`, else the first focusable element, in a microtask;
- on cleanup of the owner, leaves the stack, removes the scroll lock when no modal is left and refocuses the
  remembered element.

It does **not** insert itself into the document: put the returned element in a `Portal` (or `openLayer`).

## Parameters

`FrameOptions`: `onClose` (required), `children`, `title`, `label`, `footer`, `size` (`sm` / `md` / `lg` / `full`,
may be a signal), `dismissable` (value or accessor), `modal` (default `true`), `closeButton`, `closeLabel`, `motion`,
`role`, `class`, and `kind: "drawer"` (panel classes of a Drawer instead of a centred dialog).

## Returns

The scrim element (`HTMLElement`) with the panel as its first child.

## Example

```tsx
import { frame } from "march/ui";
import { Portal } from "march";

// a component author's lightbox: the dialog frame, own content, mounted in the dialog layer
// render it inside an <If> so closing disposes the frame (stack entry, scroll lock, focus restore)
function Lightbox(props: { src: string; alt: string; onClose: () => void }) {
  // built once, in the component's owner
  const overlay = frame({
    label: props.alt, size: "full", class: "lightbox", onClose: () => props.onClose(),
    children: <img src={props.src} alt={props.alt} />,
  });
  return <Portal layer="dialog">{overlay}</Portal>;
}
```

## Common mistakes

- Calling it outside an owner: the cleanup never runs, so the stack entry, the scroll lock and the focus restore leak.
- Forgetting the Portal: the frame is created but never shown.
