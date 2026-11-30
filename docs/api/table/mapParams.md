`mapParams(params, names?, cursorMode?)` adapts the parameters a table sends to the server to the names your API
expects. A table always speaks the same vocabulary: `page`, `size`, `offset`, `cursor`, `sort`, `filters`, `search`.
Real APIs say `limit` and `skip`, or `pageSize`, or `order=-name`. `paramNames` on `createTable()` / `<Table>` describes the
translation, and this function applies it. `createTable` calls it for you to build `source`'s argument; you call it
yourself to test a mapping or to build the same request elsewhere.

## When to use

- Your API uses other parameter names, wants only some of them, or wants `sort` in its own format: set **paramNames** on
  the table (this function does the work).
- The API already accepts `page`, `size`, `sort`, `filters` and `search` as they are: set nothing.
- Checking what a mapping produces without a table: call `mapParams` with a sample.

## Parameters

- `params` — the table's query: `{ page, size, offset, cursor, sort, filters, search }` (`sort` is a list of
  `{ key, dir }`, `filters` an object of non-empty filter values, `offset` is `(page - 1) * size`).
- `names` — the mapping, or nothing. Either:
  - a function `(params) => object`: it receives everything and returns exactly what to send (cursor mode filtering
    does not apply);
  - an object keyed by parameter name, where each value is
    - a string: the name to send it under (`size: "limit"`),
    - `null` or `false`: do not send it (`page: null`),
    - a function `(value, params) => object`: its returned keys are merged into the request, so one parameter can become
      several (`sort: (s) => ({ order: s.map(…).join(",") })`),
    - left out: sent under its own name.
- `cursorMode` — when true, `page` and `offset` are dropped (the server pages by `cursor`); when false or omitted,
  `cursor` is dropped. The table passes `paging === "cursor"`.

## Returns

A plain object of parameters to send to your API. Keys not in the table's vocabulary are passed through unchanged.

## Example

```ts
import { mapParams, createTable } from "march/table";

const query = { page: 3, size: 20, offset: 40, cursor: null, sort: [{ key: "name", dir: "desc" }], filters: {}, search: "ada" };

mapParams(query, { size: "limit", offset: "skip", page: null, search: "q", sort: (s: typeof query.sort) => ({ order: s.map((x) => (x.dir === "desc" ? "-" : "") + x.key).join(",") }) });
// { limit: 20, skip: 40, order: "-name", filters: {}, q: "ada" }

// the same mapping on a table: source receives the mapped object
const users = createTable({
  paramNames: { size: "limit", offset: "skip", page: null },
  source: async (p, { signal }) => (await fetch(`/api/users?limit=${p.limit}&skip=${p.skip}`, { signal })).json(),
});
```

## Common mistakes

- Mapping `page` to `null` while the API needs it: nothing sends it any more. Drop only what the server ignores.
- A function mapper that returns the keys you did not touch: the function form replaces everything; copy what you still
  need (`{ ...p, limit: p.size }`).
- Forgetting that `sort` is a list of `{ key, dir }`: a plain rename sends the whole array; use a function value to
  format it for your API.
