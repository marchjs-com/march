`crud(source, options)` builds a complete admin screen for one kind of record: a searchable, sortable, paged table with
a "New" button, an edit dialog opened by clicking a row, and a delete action with confirmation. You describe the data
with a schema (the fields and their types) and a source (four functions that talk to your backend); `crud` wires
`Table`, `Form`, `Dialog` and `action()` together, including permissions and the "why are you doing this" reason
prompt. It returns a ready element to put in a page.

## When to use

- Back-office screens: products, users, orders: any list where people create, edit and delete rows.
- You need something the generated screen cannot do (a wizard, an inline spreadsheet, a custom layout): build it from
  `createTable`, `Table` and `Form` yourself, or use `crud` and add `rowActions`, `bulkActions` and `expand`.
- A read-only list: use `Table` directly; `crud` with only `list` also works (no New / Edit / Delete appear).

## How it works

`crud` runs once and returns an element; the pieces are only created for the functions you provide.

- **List.** In `mode: "server"` (default) the table passes its state to `source.list(params)` (page, size, sort,
  filters, search…) and shows what comes back: `{ items, total? }`, or `{ items, nextCursor }` for cursor paging. In
  `mode: "client"` `list()` is called once, must return an array, and sorting, filtering and paging happen in the
  browser.
- **New** (only when `source.create` exists): a primary button in the table toolbar opens a dialog with a `Form` built
  from the form schema, starting from the schema defaults. After saving, the list reloads.
- **Edit** (only when `source.update` exists): clicking a row, or the row's Edit action, opens the dialog. If you gave
  `get(id)` it loads the fresh record first, otherwise the row is used. `update` receives the id, all values and a
  context `{ changed, reason }` where `changed` holds only the fields the person modified (send it as a PATCH).
- **Delete** (only when `source.remove` exists): a danger row action. It asks "Delete …?" using the row's `name`,
  `title` or id; with `reason.remove` it asks for a written reason instead and passes it to `remove(id, reason)`. A
  "Deleted" toast shows and the list reloads.
- The form schema defaults to the schema without its `readonly` fields (they appear in the table but not in the form),
  unless you pass `formSchema`. Errors your `create` / `update` throws are shown by the form; field errors
  (`err.fieldErrors`) land on the fields.
- `can: { create, update, remove }` are permission checks; an action the person is not allowed to run is hidden. If the
  person cancels the reason prompt while saving, the form simply stays open.

## Parameters

- `source` — `list(params)` (required), and optionally `get(id)`, `create(values)`, `update(id, values, { changed,
  reason })`, `remove(id, reason?)`. A missing function removes its UI.
- `options.schema` — the record type: columns and form fields come from it. Required.
- `formSchema` — a different schema for the dialog form.
- `title` — also used as the cache key of the client-mode list; use distinct titles for different cruds on one page.
- `rowKey` — the id field, default `"id"`. `columns` — explicit table columns instead of the schema's.
- `mode` — `"server"` (default) or `"client"`. `paging` (`true`, `false` or `"cursor"`), `pageSize`.
- `rowActions`, `bulkActions` — extra actions; Edit and Delete are added for you. `expand(row)` renders an expandable
  detail row; `empty` is the content shown when there are no rows.
- `urlKey` keeps the table state (page, sort, filters) in the address bar under that key; `storageKey` remembers column
  choices in the browser.
- `can`, `reason` (`{ save?: n, remove?: n }`, the minimum length of the reason), `labels` (`create`, `edit`, `remove`
  texts), `dialogSize` (`"sm" | "md" | "lg" | "full"`, default `"md"`).

## Returns

An element (a `Table` with the toolbar button and actions). Place it in your page; there is nothing to dispose.

## Example

```tsx
import { crud } from "march/crud";
import { schema } from "march/schema";
import { Page } from "march/ui";

const Product = schema({
  name: { type: "text", required: true, max: 80 },
  price: { type: "money", currency: "EUR", min: 0 },
  status: { type: "pick", options: ["draft", "live"], default: "draft" },
  updatedAt: { type: "datetime", readonly: true },   // shown in the table, not in the form
});

const api = (path: string, init?: RequestInit) => fetch(`/api/products${path}`, init).then((r) => r.json());

const source = {
  list: (p: Record<string, unknown>) => api(`?page=${p["page"]}&size=${p["size"]}&q=${p["search"] ?? ""}`), // { items, total }
  get: (id: unknown) => api(`/${id}`),
  create: (v: object) => api("", { method: "POST", body: JSON.stringify(v) }),
  update: (id: unknown, _v: object, ctx: { changed: object }) => api(`/${id}`, { method: "PATCH", body: JSON.stringify(ctx.changed) }),
  remove: (id: unknown) => api(`/${id}`, { method: "DELETE" }),
};

export function Products() {
  return <Page title="Products">
    {crud(source, { schema: Product, title: "Products", urlKey: "p", reason: { remove: 10 } })}
  </Page>;
}
```

## Common mistakes

- Returning a bare array from `list` in server mode and expecting paging: return `{ items, total }` (an array is only
  for `mode: "client"`).
- Sending all values on update when the server expects a patch: use `ctx.changed`.
- Forgetting that a missing `create` / `update` / `remove` hides that button: if "New" does not appear, check `source`
  and `can`.
- Two cruds on one page with the same `title` in client mode: they share a cache key; give each its own title.
