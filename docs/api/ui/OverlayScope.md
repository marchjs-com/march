`OverlayScope` is a box that keeps the layers opened inside it inside it. Normally a drawer, a dialog, a menu or a
toast covers the whole browser window, because it is drawn in a layer on top of the page. When the content that opens
it is a website shown in a preview pane, a phone in a **DevicePreview**, a dashboard panel or a component demo, that is
wrong: the drawer of a previewed site should slide in from the preview's edge, not the window's. Wrap that content in
an OverlayScope and its layers open in the box instead.

## When to use

- A preview or a demo of a site or component that opens its own overlays: **OverlayScope**.
- A phone or tablet frame with the same behaviour plus touch and device events: **DevicePreview**, whose screen is an
  OverlayScope.
- A dialog that must cover the page even though it is opened from inside a scope (a "really delete the project?"
  confirmation in an editor panel): keep the scope and open that one with `target: "page"`.
- Simply clipping content: `overflow: hidden` on a box; OverlayScope does not clip, it changes where layers live.

## How it works

The component runs once and returns a `<div class="m-overlay-scope">` holding the children. It sets
`position: relative` and `contain: layout` on it (through the CSSOM, so a strict Content Security Policy is fine),
which makes the box the containing block of every `position: fixed` element inside it: a drawer's or a dialog
backdrop's `inset: 0` now covers the box, with no change to those components. `isolation: isolate` gives it its own
stacking context, so its layers never mix with the page's.

It also provides `OverlayScopeContext` to everything inside. When a layer opens, `openDialog`, `openDrawer`, `prompt`,
`confirm` and `<Portal layer>` ask **overlayScopeFor()**, which finds this box from the calling component, or from the
element of the event being handled, or from the focused element. The layer is then appended to the box. A modal layer
makes only the box's other content inert; the page outside keeps working. When the scope or the layer goes away,
everything is removed as usual.

## Props

- `class` — extra class on the box (a string, array, object or accessor). Give it a size: the box is as big as its
  content unless you set a height.
- `children` — the content. Layers opened by it, or while it has the focus, stay inside the box.

Layers choose with their `target` option: `"nearest"` (the default: this scope when there is one), `"page"` (the whole
window anyway), or a scope element.

## Example

```tsx
import { OverlayScope, Button, openDrawer, openDialog } from "march/ui";

function SitePreview() {
  return <OverlayScope class="site-preview">
    {/* opened from inside the scope: the drawer slides in from the preview's edge */}
    <Button on:click={() => openDrawer((close) => <MobileMenu onPick={() => close()} />, { side: "start" })}>
      Menu
    </Button>
    {/* this one must cover the whole window */}
    <Button variant="danger" on:click={() => openDialog(() => <ResetWarning />, { target: "page" })}>
      Reset the site
    </Button>
  </OverlayScope>;
}
```

```css
.site-preview { height: 640px; border: 1px solid var(--m-border); overflow: auto; }
```

## Accessibility and keyboard

Focus moves into a dialog opened in the scope and back to the opener when it closes, as on the page. While a modal
layer is open, only the inside of the scope is `inert`, so the surrounding page (the showcase around a preview, the
editor around a panel) stays reachable with the keyboard and assistive technology. Escape and outside clicks work as
the layer itself defines.

## Common mistakes

- An OverlayScope with no height around content that opens a full-height drawer: the drawer is as tall as the box,
  which may be only a few pixels. Give the box a height.
- Opening a layer from a timer or a fetch callback: there is no calling component, no event and maybe no focus inside
  the box, so it opens on the page. Pass the scope as `target` (keep it with `useContext(OverlayScopeContext)` while
  the component runs).
- Putting `transform` or `filter` on the box for an effect and wondering why it already behaved like a scope: those
  also create a containing block for fixed elements; OverlayScope additionally routes the layers into it.
