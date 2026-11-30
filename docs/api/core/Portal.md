`Portal` renders its children **somewhere else in the page** while they stay part of the component that wrote them.
The nodes move; everything else stays: signals, context (theme, language, providers) and cleanup all still belong to the
component that contains the `<Portal>`. It solves the classic problem of a dialog, menu or tooltip that must not be
clipped by `overflow: hidden`, covered by a `z-index`, or scaled by a parent's `transform`.

## When to use

- A floating thing above the page: dialog, drawer, popover, menu, tooltip, toast. Give it a `layer`.
- Content that belongs to a distant part of the shell: a page puts its buttons into the app's top bar. Mark the place with
  `<PortalTarget name="toolbar" />` and send content with `<Portal to="toolbar">`.
- Rendering into one specific element you already have (a canvas overlay, a shadow root host): `mount`.
- The ready-made components (Dialog, Popover, Menu, Tooltip) already use a Portal; use those instead of writing your own.
- Inline content that just sits where it is written: no Portal.

## How it works

`Portal` returns `null` in place and moves a wrapper box (`display: contents`, so it adds no layout box) to its
destination. Exactly one destination mode applies, in this priority:

1. `to="name"`: into the element of the `<PortalTarget name>`. Several Portals can feed one target; they are sorted by
   `order` (ascending; equal means the order they mounted). If the target does not exist yet (a lazily loaded shell), the
   content waits and moves in when it appears; if the target goes away, the content leaves it again.
2. `mount={element}`: appended to that element or fragment.
3. otherwise a **layer** (default `"popover"`): a new entry in a shared stack, see `openLayer`. The last layer opened is
   on top; layers of the kinds `dialog`, `drawer`, `palette` and `lightbox` are *modal*: while open, the page and the layers
   below become `inert` (not clickable, not focusable).

When the component that rendered the Portal is disposed (the `<If>` closes, the route changes), the box is removed and
the layer closes. Children are read through `props.children`, so they stay live.

## Props

- `children`: the content to move.
- `layer` (`"popover"` default, `"menu"`, `"tooltip"`, `"dialog"`, `"drawer"`, `"palette"`, `"lightbox"`, `"toast"`, `"fx"`,
  `"drag"`): which kind of layer. Toasts and effects (`fx`, `drag`) always stay above the others.
- `to` (`string`): name of a `PortalTarget`.
- `order` (`number`, default `0`): position among the Portals of one target.
- `mount` (`Element | DocumentFragment`): a specific destination.
- `target` (`"nearest"` default, `"page"` or an element): for layers only. By default a layer opens inside the nearest
  `<OverlayScope>` (a preview, a panel) so that a modal there does not block the whole app; `"page"` forces the page; an
  element names the scope.

## Example

```tsx
import { Portal, PortalTarget, If } from "march";

function Shell(props: { children?: unknown }) {
  return <div class="shell">
    <header><PortalTarget name="actions" as="div" label="Page actions" /></header>
    <main>{props.children}</main>
  </div>;
}

function InvoicePage() {
  let $confirm = false;
  return <section>
    {/* these buttons render inside the header's target */}
    <Portal to="actions" order={10}>
      <button on:click={() => { $confirm = true; }}>Delete</button>
    </Portal>
    <If when={$confirm}>
      {/* a modal layer: the page becomes inert while it is open */}
      <Portal layer="dialog">
        <div role="dialog" aria-label="Delete invoice">
          <p>Delete this invoice?</p>
          <button on:click={() => { $confirm = false; }}>Cancel</button>
        </div>
      </Portal>
    </If>
  </section>;
}
```

## Common mistakes

- Expecting CSS of the original parent to apply: the content now sits elsewhere in the DOM, so selectors like
  `.card .tooltip` no longer match.
- Using `to` before any `PortalTarget` exists and thinking the content is lost: it waits, but it will not show anything
  until a target with that name mounts.
- Giving a modal layer no way to close and no focus handling: use Dialog, which does both.
- Building your own tooltip with a Portal when the `m:tip` prop would do.
