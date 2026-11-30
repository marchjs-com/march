`params()` returns the values the current URL filled into the route's placeholders: on `/users/42` matched by
`/users/:id` it returns `{ id: "42" }`. It is a reactive function, so a page that reads it updates when the address
changes.

## When to use

- Inside a page or layout that needs the id (or slug, or wildcard) from the address: **params()**.
- A page component also receives `props.params` (the same values) when the route is rendered by the router; `params()`
  reaches them from deeper components without passing props down.
- Query-string values (`?tab=2`): `query()` or `queryParam()`.

## How it works

It reads the current match's `params` and returns `{}` when no route matches (or before the first navigation). Values are
always **strings**, decoded from percent-escapes; convert numbers yourself. An optional param that is not in the URL is
absent. A wildcard `*rest` gives its remainder with slashes (`"guide/intro"`). Because the call reads a signal, using it
in JSX, `computed` or an effect subscribes to it. By default a new page instance is created when params change; set
`keep: true` on the route to keep one instance and let it react to `params()` (a search page, a docs viewer).

## Example

```tsx
import { params } from "march/router";

export default function UserPage() {
  // numbers are strings in the URL: convert where you need a number
  const id = () => Number(params().id);
  const user = resource(() => api.user(id()));
  return <h1>{() => user()?.name ?? `User ${params().id}`}</h1>;
}
```

## Common mistakes

- Destructuring once (`const { id } = params()`) at the top and expecting updates on a kept page: call `params()` inside the
  reactive part.
- Comparing `params().id === 42`: it is `"42"`.
