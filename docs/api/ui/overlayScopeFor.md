`overlayScopeFor(from?)` answers one question for code that is about to open a layer: "does this belong inside an
**OverlayScope**, and which one?" It returns the scope's box element, or `null` for the page. `openDialog`,
`openDrawer`, `prompt`, `confirm` and `<Portal layer>` call it for you; it is exported for authors of their own
overlays (a custom menu, a floating panel, a create-menu that fans out from a button) that must follow the same rule.

## When to use

- Your component opens something with `openLayer` or positions a floating element itself, and it should stay inside a
  preview or device frame when it is used there.
- For ordinary dialogs and drawers you do not need it: they already ask.
- When you know the scope already (you read **OverlayScopeContext** during setup), pass that element directly.

## Parameters

- `from` — optional. An element the layer belongs to, usually the button that opens it. Pass it when you call from an
  event handler or a callback, where there is no component around the call.

## Returns

The scope element or `null`, found in this order:

1. the OverlayScope around the calling component (from **OverlayScopeContext**), when called during a component's setup;
2. otherwise, with `from`: the nearest `.m-overlay-scope` around `from` (or `null` if there is none);
3. otherwise, the scope around the target of the event being handled right now (`window.event`), so a pressed button
   counts even when it did not take the focus;
4. otherwise, the scope around the focused element;
5. otherwise `null`: the page.

## Example

```tsx
import { overlayScopeFor, Button } from "march/ui";

function FanMenuButton(props: { open: (host: HTMLElement | null, at: DOMRect) => void }) {
  return <Button on:click={(e: MouseEvent) => {
    const button = e.currentTarget as HTMLElement;
    // inside a DevicePreview this is the phone's screen; on a normal page it is null
    const host = overlayScopeFor(button);
    props.open(host, button.getBoundingClientRect());
  }}>Create</Button>;
}
```

## Common mistakes

- Calling it from a timer or after an `await` without `from`: there is no event or calling component then, and the
  focus may be elsewhere, so you get the page. Pass the element.
- Measuring against the window when a scope was found: inside a scope, fixed positions are relative to the box. Subtract
  `host.getBoundingClientRect()` from your coordinates.
