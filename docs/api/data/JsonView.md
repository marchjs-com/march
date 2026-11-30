`JsonView` shows a JSON-like value as a collapsible, read-only tree: an API response, a settings object, a log entry,
the state of a store while you debug. Keys, strings, numbers, booleans and `null` each get their own theme colour.
Every object and array is a button that opens and closes it, and a closed one shows how many keys or items it holds,
so a large response stays readable. Dates print as ISO strings and a circular reference is marked instead of looping
forever.

## When to use

- Inspecting structured data whose shape you do not know in advance (developer tools, admin screens, webhooks,
  error details): **JsonView**.
- Showing the same data as source text people copy: **CodeView** with `JSON.stringify(value, null, 2)`.
- Editing JSON: a code editor component, not JsonView (it is read-only).
- Known fields for end users ("Name", "Email"): **KeyValue**, which reads as a definition list.

## How it works

`JsonView` returns a `<div class="m-json">` with a root `<ul>`. It reads `value` (a value or an accessor); when the
value changes the tree is rebuilt, and what a person opened or closed by hand stays as it was.

Each entry is a list item:

- primitives are a leaf in their type's colour: strings quoted (`"text"`), `undefined` written as `undefined`, a bigint
  as `12n`;
- a `Date` is a leaf with its ISO string;
- an object or an array is a `<button>` with `aria-expanded`, its key, the opening bracket and, while closed, a
  summary like `3 keys }` or `5 items ]`. Children are created only when it is opened (so a huge, mostly closed tree
  is cheap) and are created again each time it reopens;
- a value already met on the path from the root is shown as `[circular]`. The same object in two sibling places is
  shown twice; only a real cycle is cut.

Levels shallower than `open` start expanded; the default `open={1}` opens the root only.

## Props

- `value` — the data to show (any value, or an accessor of one). A function is read as an accessor: wrap a function
  you want to show as `() => fn` and give `describe`.
- `open` — how many levels start expanded. Default 1. `0` starts fully closed. Read when the tree is built.
- `labels` — your own texts: `{ items, keys, circular }`. Defaults: the translated "items" and "keys", and
  `"[circular]"`.
- `arrow` — the open / close arrow: `true` (default, a Chevron that turns), `false` (no arrow), or `(open) => node`
  where `open()` is a live accessor of that node's state.
- `describe` — `(value) => string | null`: your text for values that are not plain JSON (a function, a DOM element, a
  signal, a class instance). A string shows that text as a leaf; `null` / `undefined` lets JsonView draw the value.
- `label` — accessible name of the root list.
- `class` — extra classes on the root.

## Example

```tsx
import { JsonView } from "march/data";

function WebhookDetails(props: { delivery: () => { id: string; payload: unknown } }) {
  return <section>
    <h3>Payload</h3>
    {/* two levels open; closed objects say "4 fields }" instead of "4 keys }" */}
    <JsonView
      value={() => props.delivery().payload}
      open={2}
      label="Webhook payload"
      labels={{ items: "entries", keys: "fields" }}
      describe={(v) => (v instanceof Element ? `<${v.tagName.toLowerCase()}>` : null)}
    />
  </section>;
}
```

## Accessibility and keyboard

The tree is nested lists, the root one named by `label`. Every object and array is a native disclosure button with
`aria-expanded`: Tab moves between them, Enter or Space opens and closes one. It is deliberately not an ARIA tree, so
there is no arrow-key model to learn. Colour is never the only cue: strings keep their quotes and the brackets show the
structure.

## Common mistakes

- Expecting `open` to reset the tree when `value` changes: branches opened or closed by hand keep their state; `open`
  only decides the starting state of branches nobody touched.
- Passing a function as `value` to show it: it is called as an accessor. Use `value={() => fn}` with `describe`.
- Rendering a 10,000-item array with a high `open`: every opened level builds all its rows. Keep `open` low for big
  data and let people expand.
- Using it for user-facing summaries: raw keys like `created_at` are for developers; use KeyValue for end users.
