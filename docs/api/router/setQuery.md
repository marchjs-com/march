`setQuery(values, options?)` changes the query string of the current address (`?sort=price&page=2`) without leaving the
page. It merges your values into what is already there, so you change `page` and leave `sort` alone. Because the state
is in the URL, it survives a reload, can be shared and works with back/forward. Everything that reads `query()` or
`queryParam()` updates.

## When to use

- Filters, sort order, page number, search text, selected tab: any screen state a person might bookmark or share.
- One parameter only: `queryParam("tab")` and its `.set()` are shorter.
- Moving to a different path: `navigate()`.
- State nobody links to: a signal.

## How it works

It reads the current query string, applies each entry of `values`, and then navigates to the same path with the new
query (`navigate(path + "?" + …, { replace, force: true })`). `force: true` means the navigation runs even though the
path is unchanged. Leave guards (`beforeLeave`) still apply.

- For each key the old values are removed first; then new ones are added.
- `null`, `undefined`, `""` or an empty array **remove** the key.
- An array adds the key several times (`{ tag: ["a", "b"] }` → `?tag=a&tag=b`); other values are converted with `String`.
- Keys you do not mention stay as they are. The `#hash` part of the address is not carried over by this call.
- It returns a promise that resolves when the navigation has finished.

## Parameters

- `values` — `Record<string, unknown>`: keys to set or remove.
- `options.replace` — default **`true`**: the current history entry is replaced, so typing in a search box does not
  fill the back button. Pass `false` to add an entry (a page change a person may want to go back from).

## Returns

`Promise<void>`.

## Example

```tsx
import { query, setQuery } from "march/router";

export default function Products() {
  return (
    <div>
      <input
        placeholder="Search"
        value={(query().q as string) ?? ""}
        on:input={(e) => setQuery({ q: e.currentTarget.value, page: null })}
      />
      <button on:click={() => setQuery({ page: Number(query().page ?? 1) + 1 }, { replace: false })}>Next page</button>
    </div>
  );
}
```

## Common mistakes

- Expecting the other parameters to disappear: they stay unless you pass `null` for them.
- Storing objects: values are converted with `String`; encode them yourself.
- Calling it before `createRouter()`.
