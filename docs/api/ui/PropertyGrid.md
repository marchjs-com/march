`PropertyGrid` is an inspector panel: a searchable, grouped list of properties, each edited with the form control that
fits its type (text box, number, slider, switch, select, segmented buttons, colour, text area, or a control of your own).
It is the right side panel of a designer or editor: pick something on the canvas and show its width, colour and
visibility here. It also gives you what an editor needs around those fields: undo and redo for every edit, a marker on
rows that differ from the saved values with a reset button each, a Revert / Save footer, and a warning before the page is
left with unsaved changes.

## When to use

- Editing many named values of one object, in groups, with live feedback: **PropertyGrid**.
- A form that the user submits once (sign-up, settings page): **Form** with a schema; it validates and submits, with no
  inspector-style undo.
- A table of records: **DataGrid**.
- One value with its own label: the single control (**NumberInput**, **Toggle**...) inside a **Field**.

## How it works

Two inputs describe the grid. `properties` is the list of rows (`PropertySpec`), and `value` is the object they edit,
where each row reads and writes `value[spec.key]`. `value` follows the common control model: `bind:value={$obj}`, a
signal, or a live value with `onChange`. An edit always creates a **new object** (`{ ...old, [key]: v }`).

A `PropertySpec` has: `key`, `label`, `type` (`"text"` default, `"textarea"`, `"number"`, `"int"`, `"slider"`, `"switch"`,
`"select"`, `"segmented"`, `"color"`), or `control` (any component called with `value`, `setValue`, `id`, `labelledby`
and the row's options), plus `group`, `description`, `name`, `options`, `min`, `max`, `step`, `unit`, `placeholder`,
`readonly`, `keywords`, `hidden(values)` and `validate(value, values)`.

- **Rows are built once** per spec and only shown or hidden by the search and by `hidden`, so a slider being dragged keeps
  focus and its pointer while the values change around it.
- **Groups.** Rows with the same `group` share a collapsible section; `groups` sets their order, `openGroups` which are
  open at first and `persist` keeps the open/closed state in `localStorage` under `m.pg.<persist>`. With more than one group
  a tool row appears (open all / close all, one chip per group; `groupTools`). A search opens all groups while it lasts.
- **Search** matches label, key, group, `keywords` and description (`search={false}` removes it).
- **Saved values and changes.** The grid compares `value` with `saved` (default: the value at the start, then whatever
  `onSave` saved). Changed rows get a dot and a reset button, groups show a count, and `api.changes()` lists the keys.
- **Undo.** Each edit is pushed on the app's undo stack (`history`; typing in one field within a moment merges into a
  single step); `history={false}` turns it off. Undo / Redo buttons show in the header (`historyButtons`).
- **Saving and leaving.** With `onSave`, a Save button appears (disabled with nothing to save); the grid also registers
  with the dirty-state manager (`dirty`), so leaving the page warns and `saveAll()` runs `onSave`. `api` hands you
  `changes()`, `save()`, `revert()`, `markSaved()` and `focus(key)`.
- **Errors.** `validate` returns a message (or null); it shows under the row, marks it invalid and is announced.
  Validation does not block `onSave`; check `api.changes()` and your own rules when saving.

## Props

- `properties`, `value` / `bind:value` / `onChange`, `saved`, `onSave`, `api`.
- `label` — accessible name and the undo / dirty label (default "Properties"). `id` — dirty-state id.
- `groups`, `openGroups`, `persist`, `groupTools`; `layout` (`"auto"`: label beside the editor and stacked when narrow, or
  `"stacked"`).
- `search`, `historyButtons`, `resetButtons`, `changeMarks`, `footer` (all default true).
- `history`, `dirty` — your own `UndoStack` / `DirtyState`, or `false` for none.
- `labels` — own texts (search, general, empty, noMatch, changed, revert, save, undo, redo, reset...). `class`.

## Example

```tsx
import { PropertyGrid, type PropertySpec } from "march/ui";

const specs: PropertySpec[] = [
  { key: "label", label: "Label", group: "Content" },
  { key: "size", label: "Size", type: "segmented", group: "Look", options: ["sm", "md", "lg"] },
  { key: "radius", label: "Radius", type: "slider", group: "Look", min: 0, max: 24, unit: "px", hidden: (v) => !v.border },
  { key: "border", label: "Border", type: "switch", group: "Look" },
  { key: "tint", label: "Colour", type: "color", group: "Look",
    validate: (v) => (v ? null : "Pick a colour") },
];

function Inspector(props: { save: (v: Record<string, unknown>) => Promise<void> }) {
  let $values: Record<string, unknown> = { label: "Buy", size: "md", border: true, radius: 8, tint: "#4f7cff" };
  return <PropertyGrid label="Button properties" properties={specs} bind:value={$values} onSave={props.save} persist="button" />;
}
```

## Accessibility and keyboard

The grid is a `<section>` named by `label`. Each row's name is connected to its editor (a real `<label for>` when the
editor is one field, `aria-labelledby` for multi-choice controls); descriptions and errors are linked with
`aria-describedby`, errors are `role="alert"`, and the footer is a status region. Reset buttons are in the Tab order only
while the row is changed. Group headers are disclosure buttons.

## Common mistakes

- Mutating the `value` object in place or reusing the same object: the grid compares values deeply but needs a new object
  to notice.
- Giving two specs the same `key`: they share one value and one row slot.
- Expecting `hidden` to remove a property: the value stays in the object, still counts as a change and is still
  validated; only the row is not shown.
- Passing `saved` from the same signal as `value`: nothing would ever differ. `saved` is the last stored copy.
