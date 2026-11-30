`Toolbar` is a horizontal bar of controls with two groups: the children on the start side and an optional `end` group
pushed to the far end. It is the strip above a table (search and filters on the left, "Export" and "New" on the
right), the action row of an editor, the controls above a chart. It carries `role="toolbar"` and an accessible name,
so assistive technology announces the bar as one set of related controls.

## When to use

- A group of related controls that act on the same thing (the table below, the document being edited): **Toolbar**.
- Plain spacing of a few buttons with no shared meaning: a row **Stack**.
- Buttons that form one choice (Day / Week / Month): a **ButtonGroup** or **Segmented** inside the toolbar.
- A toolbar that must fold extra buttons into a "more" menu when space runs out: **OverflowToolbar**.
- The bold header of a panel with a title and close button: **PanelHeader**.

## How it works

`Toolbar` runs once and returns a `<div class="m-toolbar" role="toolbar">` with a `.m-toolbar-start` group holding the
children and, when `end` is given, a `.m-toolbar-end` group. The start group grows to take the free space, so the end
group sits at the far end (mirrored in right-to-left pages). Both groups wrap onto a new line when the bar is too
narrow, with a 0.5rem gap between controls. `label` is a binding (a signal updates `aria-label`); whether there is an
end group is decided once, when the toolbar is created.

## Props

- `label` — the accessible name (`aria-label`), e.g. `"Table actions"`. A string or an accessor. Without it no
  `aria-label` is written.
- `end` — the controls on the end side: a node or a fragment.
- `class` — extra class on the root (`.m-toolbar`).
- `children` — the controls on the start side.

## Example

```tsx
import { Toolbar, SearchBox, Select, Button } from "march/ui";
import { plus, download } from "march/icons";

function OrdersToolbar(props: { exportCsv: () => void; create: () => void }) {
  let $query = "";
  let $status = "open";
  return <Toolbar label="Order list" end={<>
      <Button variant="ghost" icon={download} on:click={props.exportCsv}>Export</Button>
      <Button variant="primary" icon={plus} on:click={props.create}>New order</Button>
    </>}>
    {/* start side: what narrows the list */}
    <SearchBox bind:value={$query} placeholder="Search orders" />
    <Select aria-label="Status" placeholder={false} options="open, shipped, cancelled" bind:value={$status} />
  </Toolbar>;
}
```

## Accessibility and keyboard

The bar is announced as a toolbar with its `label`; always give one when the page has more than one toolbar. Each
control keeps its own keyboard behaviour and stays in the Tab order: Toolbar does not add arrow-key navigation between
its controls. If you want a single Tab stop with arrow keys, call `rovingFocus(el)` from `march/behaviors/roving-focus` on
the toolbar element.

## Common mistakes

- Leaving out `label`: screen readers then announce an unnamed toolbar, which tells nothing.
- Making `end` conditional with a signal (`end={$canEdit ? <Button /> : null}`): the end group is created once. Keep
  `end` and hide the control inside it (`m:can`, `<If>`), or toggle `disabled`.
- Putting unrelated page content (a title, paragraphs) in a toolbar: it is for controls; use a Stack or PanelHeader
  for a title row.
