`KeyValue` shows facts about one thing as label / value pairs: the "Details" part of a customer, order or server page
("Email: ada@example.com", "Plan: Business", "Created: 3 March"). It renders a real definition list (`<dl>`), so
screen readers read each label with its value, and it can flow the pairs into two to four columns. You give it rows
(or simply an object), and empty values get a placeholder instead of a blank gap.

## When to use

- Read-only details of one record: **KeyValue**.
- Editing pairs (HTTP headers, environment variables): **KeyValueEditor**.
- A few big numbers side by side ("128 posts · 1.2k followers"): **StatTile** (KeyValue rows are StatTiles in a
  quieter, text style).
- Many records with the same fields: a table (**DataGrid**), not one KeyValue per record.

## How it works

`KeyValue` runs once and returns a `<dl class="m-kv">`. Each row is a `StatTile` with `term` set, so it renders a
`<div class="m-kv-row">` holding a `<dt>` (the label) and a `<dd>` (the value, with the hint inside it). The tile is
drawn with `emphasis="text"`: the value reads like body text and wraps instead of being a big number.

- `items` may be an array of rows or a plain object. With an object, each key becomes a label and its value the value,
  in the object's key order.
- The list of rows is a live block: when `items` (a signal or accessor) changes, or a row's `hidden` accessor changes,
  the rows are drawn again. Inside a row, `label`, `value` and `hint` can each be accessors and update on their own.
- A value that is `null`, `undefined` or `""` shows `empty` (default `"—"`). `0` and `false` are real values and are
  shown.
- `columns` adds a grid class (`m-kv-cols-2` … `m-kv-cols-4`). On screens narrower than 1024 px three or four columns
  become two, and below 640 px every multi-column list becomes one column.

## Props

- `items` — the rows: an array of `{ label, value, hint?, hidden? }`, an object (`{ Plan: "Business", Seats: 48 }`),
  or a signal / accessor of either. `null` or `undefined` draws an empty list.
  - `label` — the term: text, a node or an accessor.
  - `value` — the description: text, a number, a node (a Badge, a link, a formatted date) or an accessor.
  - `hint` — a small muted line under the value, inside the same `<dd>` ("incl. VAT", "verified").
  - `hidden` — `true` (or an accessor returning true) leaves the row out entirely, label and all.
- `columns` — how many columns the rows flow into. `2`, `3` or `4`; anything above 4 is treated as 4, and 1 or no
  value means a single column. Not reactive.
- `empty` — what to show for an empty value. Default `"—"`. Text or a node.
- `class` — extra classes on the `<dl>`.

The parts carry stable classes for styling: `m-kv-row`, `m-kv-label`, `m-kv-value`, `m-kv-hint`.

## Example

```tsx
import { KeyValue } from "march/data";
import { Badge } from "march/ui";

function CustomerDetails(props: { customer: { email: string; phone?: string; plan: string; seats: number; vatId?: string } }) {
  let $showBilling = false;
  return <section>
    <KeyValue columns={2} items={[
      { label: "Email", value: () => props.customer.email, hint: "verified" },
      // an empty phone shows the placeholder, not a blank cell
      { label: "Phone", value: () => props.customer.phone },
      { label: "Plan", value: <Badge tone="info">{props.customer.plan}</Badge> },
      { label: "Seats", value: () => props.customer.seats },
      // the row disappears while the accessor is false
      { label: "VAT ID", value: () => props.customer.vatId, hidden: () => !$showBilling },
    ]} empty="Not set" />
    <button on:click={() => { $showBilling = !$showBilling; }}>Toggle billing</button>
  </section>;
}

// the short form: an object, keys become labels
<KeyValue items={{ Region: "eu-west-1", Runtime: "Node 22", Instances: 4 }} />
```

## Accessibility and keyboard

It is a native `<dl>` with `<dt>` / `<dd>` pairs (each pair wrapped in a `<div>`, which HTML allows), so assistive
technology announces the label together with its value. There is nothing to focus unless your values contain links or
buttons. Long values wrap (`overflow-wrap: break-word`) instead of overflowing. Use text labels: an icon alone as a
label gives screen readers nothing to read.

## Common mistakes

- Putting the whole record object in `items` when it has nested objects or arrays: each value is rendered as is, so
  `[object Object]` appears. Pick the fields and format them.
- Writing `value: customer.email` inside a component whose `customer` prop changes: that reads the value once. Use an
  accessor (`value: () => props.customer.email`) to stay live.
- Expecting `0` or `false` to show the placeholder: only `null`, `undefined` and `""` do.
- Using `columns={6}` and expecting six columns: the maximum is 4.
- Hiding a row with CSS: use `hidden`, which removes both `<dt>` and `<dd>`, so screen readers do not read a lonely
  label.
