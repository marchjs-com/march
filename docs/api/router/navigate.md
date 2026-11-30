`navigate(to, options?)` moves the app to another page from code: after a form is saved, after a login, when a timer
runs out. It writes a new browser history entry (so Back works), shows the matching page and returns a promise that
settles once the navigation has finished.

## When to use

- From an event handler or an async function: **navigate()**.
- From markup, where the person clicks: use **Link**. It is a real `<a>` (opens in a new tab, can be copied) and
  prefetches the page; `navigate()` is for when there is no link to click.
- To change only the query string (`?tab=2`): `setQuery()` or `queryParam()`.

## How it works

`to` is a same-origin path, optionally with `?query` and `#hash`. If you installed the generated `pages.d.ts`, only
registered routes type-check. A target with a scheme (`https:`, `mailto:`) or `//host` throws, because the router
cannot navigate away from the app.

1. If the path differs from the current one and a `beforeLeave` check says no, nothing happens and the promise resolves.
2. The scroll position is saved, then the history entry is pushed (`replace: true` replaces it instead).
3. Redirects, guards and the lazy page load run; the promise resolves when the page is shown (also after a failed load,
   which shows the error view, or after a guard redirected).

Options:

- `replace` (default `false`): replace the current entry. Use it for redirects and for flows where Back must not return
  to the step just left (after login).
- `state`: an object stored in the history entry (survives reload and Back); it is not part of the URL.
- `force` (default `false`): skip the `beforeLeave` checks. `setQuery` uses it.
- `modal` (default `false`): open the page over the current one in the `<Outlet name="modal" />`; Back closes it.

## Example

```tsx
import { navigate } from "march/router";

async function save(draft: Draft) {
  const saved = await api.post("/posts", draft);
  // replace: Back from the new post should not return to the empty form
  await navigate(`/posts/${saved.id}`, { replace: true });
}

const openPhoto = (id: number) => navigate(`/photos/${id}`, { modal: true });
```

## Common mistakes

- Calling it before `createRouter()`: it throws "call createRouter() first".
- Passing a full URL (`https://…`): it throws. Use `window.location` for another site, or an `<a href>`.
- Not awaiting it when the next line needs the new page. The promise does not reject for a page that failed to load
  (the error view shows); it rejects only in the cases above.
- Building paths by hand with unescaped values: use `fillPath("/users/:id", { id })`.
