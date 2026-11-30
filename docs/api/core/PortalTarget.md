`PortalTarget` marks a **named place** in the page where `<Portal to="name">` content from anywhere in the app is
drawn. It is the receiving end: the app shell puts `<PortalTarget name="actions" />` in its top bar, and every page can
then send its own buttons there without the shell knowing which page is open.

## When to use

- A shell with slots that pages fill: top bar actions, a side panel, a footer bar, a breadcrumb line.
- Content that must live in a different DOM place from the component that owns its state.
- For floating layers (dialog, menu, toast) you do not need a target; `<Portal layer=…>` has its own stack.
- If the content is always in the same component subtree, plain children are simpler.

## How it works

`PortalTarget` renders one element (a `div` by default) with the class `m-portal-target` and a
`data-portal-target="name"` attribute, and registers it in a table under `name` as a signal. `<Portal to="name">`
watches that signal: when the element exists it moves its content in; when it does not, the content waits.

- If **two targets with the same name** exist, the latest one mounted is used; when it goes away the previous one is
  used again, if it is still in the document.
- When the component that rendered the target is disposed, the target is unregistered, and the Portals that pointed at
  it take their content back out of the page until a new target appears.
- Content from several Portals is ordered by their `order` prop, then by mount order.
- Props it does not know (`id`, `style`, `data-*`, `aria-*`…) land on the element.

## Props

- `name` (`string`, required): the name Portals use in `to`.
- `as` (`string`, default `"div"`): the tag of the element, for example `"nav"` or `"aside"`.
- `class` (`string`): extra classes next to `m-portal-target`.
- `label` (`string`): written as `aria-label` on the element; give landmarks like `nav` / `aside` a label.

## Example

```tsx
import { PortalTarget, Portal } from "march";

function AppShell(props: { children?: unknown }) {
  return <div class="app">
    {/* pages can send controls into this bar */}
    <PortalTarget name="top-actions" as="nav" label="Page actions" class="top-actions" />
    <main>{props.children}</main>
  </div>;
}

function ReportPage() {
  return <article>
    <h1>Report</h1>
    <Portal to="top-actions">
      <button on:click={() => window.print()}>Print</button>
    </Portal>
  </article>;
}
```

## Common mistakes

- Using a different name in `Portal` (`to="topActions"` vs `name="top-actions"`): the content waits forever, silently.
- Mounting the same name in two places on purpose and expecting both to show the content: only the latest does.
- Reading the target element synchronously during setup with `portalTarget(name)` before the shell has rendered: it is
  `null` until the shell mounts; read it inside an `effect`.
