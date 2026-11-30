`Tab` declares one tab of a `<Tabs>` in JSX: its id, its label and, as children, the content of its panel. It draws
nothing by itself. It returns a small descriptor object that `<Tabs>` reads to build the tab strip, and the children
are only rendered when that tab becomes active. It exists so a set of tabs can be written as markup instead of an
array of objects; both forms produce the same tabs.

## When to use

- Tabs whose content you write inline in JSX: `<Tabs><Tab id label>…</Tab></Tabs>`.
- Tabs that come from data (a list of files, a server response): pass `tabs={…}` to **Tabs** instead.
- Never outside `<Tabs>`: on its own it renders nothing useful.

## How it works

`Tab` copies its props onto the descriptor as getters, so `label={$name}` or `badge={() => count()}` stay live, and
wraps `children` in a function. Because March children are lazy, the panel content is not created when the `<Tabs>`
is built, only when the tab is shown, and it is disposed when another tab is chosen. `<Tab>` children may also be
produced by `.map()`; Tabs follows that list as it changes.

## Props

- `id` — unique id within the Tabs; `value`, `onChange` and the `query` parameter use it. Required.
- `label` — the tab's text or node (or an accessor). Required.
- `children` — the panel content, rendered while the tab is active.
- `icon` — an icon before the label.
- `badge` — a count beside the label; `0` and `null` hide it.
- `title` — the tab's tooltip (for example why it is disabled).
- `disabled` — the tab cannot be selected or focused.
- `hidden` — the tab is left out of the strip.
- `dirty` — shows the "unsaved changes" dot.
- `closable` — shows a close mark; it and the Delete key call the Tabs' `onClose(id)`.

## Example

```tsx
import { Tabs, Tab } from "march/ui";
import { code, eye } from "march/icons";

function FileView(props: { source: () => string; valid: () => boolean }) {
  return <Tabs label="File">
    <Tab id="code" label="Code" icon={code}><CodeView code={props.source()} /></Tab>
    {/* disabled until the file parses; the tooltip says why */}
    <Tab id="preview" label="Preview" icon={eye} disabled={!props.valid()}
      title={props.valid() ? null : "Fix the errors first"}>
      <Preview source={props.source()} />
    </Tab>
  </Tabs>;
}
```

## Common mistakes

- Rendering `<Tab>` outside `<Tabs>`: it returns a descriptor object, not an element, so nothing useful appears.
- Two tabs with the same `id`: selection and the URL parameter cannot tell them apart.
- Expecting the panel's state to survive switching: the content is disposed when the tab is left.
