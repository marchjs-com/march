`memoryHistory(start = "/")` makes an address list that lives only in memory. Give it to `createRouter` and that router
works with its own private "address bar": links and `navigate()` behave as usual and `back()` walks the list, but the
real page's address, title, scroll position and Back button are never touched.

## When to use

- A router inside something that is not the page: a preview pane in an editor, a widget embedded in another app, a
  sandboxed iframe, an isolated demo.
- Tests of routing without a browser address.
- Not for a normal app: it would not be bookmarkable, shareable or survive a reload. Use the default `history` mode.

## How it works

It returns an object with the same shape the router needs from the browser (`location`, `state`, `pushState`,
`replaceState`, `back`), kept in an array. The router writes routes as `#/path` into it, like hash mode, so no base
path is involved. `pushState` drops entries ahead of the current one (as a browser does), `replaceState` overwrites the
current one, and `back()` moves one step and tells the router asynchronously, as `popstate` would. At the first entry
`back()` does nothing. There is no forward. The router with a memory history also leaves the document title and head
and the saved scroll position alone. It lives in its own module, so apps that never import it do not carry it.

## Example

```tsx
import { render } from "march";
import { createRouter, Router, Link, memoryHistory } from "march/router";

// a mini app inside a card: its navigation never changes the page's URL
createRouter({
  history: memoryHistory("/inbox"),
  routes: { "/inbox": () => import("./inbox.tsx"), "/mail/:id": () => import("./mail.tsx") },
});

render(() => <div class="card"><Link href="/inbox">Inbox</Link><Router /></div>, document.getElementById("widget")!);
```

## Common mistakes

- Creating two routers: only one exists per page, the second replaces the first, so a widget's router and the page's
  own router cannot coexist.
- Expecting the browser Back button to work with it: only `back()` of the router does.
