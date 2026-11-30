`setHeadHandler(fn)` registers one function that the router calls on every navigation with the new route's head
information: the route, its `head` definition and its title. It is the hook that lets another module (in practice
`march/seo`) turn a route's head description into real `<title>`, `<meta>` and `<link>` tags, without the router
knowing anything about SEO. Passing `null` removes the handler.

## When to use

- **App code: almost never.** Call `installSeo()` from `march/seo` and give routes a `head`; it installs this handler
  for you.
- Only if you build your own head management (a different tags library, a server-side collector) and need to know,
  after each navigation, what the matched route wants in the head.

## How it works

There is room for a single handler: setting a new one replaces the old. After a navigation has matched a route and its
guards passed, the router first applies `setMeta` (title and `description` from the route), then calls
`fn(to, head, title)`:

- `to` — the `RouteTarget` (`path`, `params`, `query`, `meta`, `route`), or `null` when no route matched ("not found").
- `head` — the page module's `head` export, else the route's `head` option, else `undefined`. It can be an object or a
  function of `to`; the handler decides how to read it.
- `title` — the resolved title (router `title` option, the page's `title`, or the route's `title`), or `undefined`.

On "not found" it is called as `fn(null, null, undefined)`. It is not called for routers with their own address
(`memoryHistory`), because their head is not the page's head.

## Parameters

- `fn` — `(to, head, title) => void`, or `null` to remove the handler.

## Example

```ts
import { setHeadHandler } from "march/router";

// log what every route asks for; real apps use installSeo() from "march/seo" instead
setHeadHandler((to, head, title) => {
  if (!to) { document.title = "Not found"; return; }
  console.log("route", to.path, "head", head, "title", title);
});

// later: stop listening
setHeadHandler(null);
```

## Common mistakes

- Using it together with `installSeo()`: the later call wins and the other stops working.
- Assuming `head` is an object: it may be a function, or missing.
- Doing slow work in the handler: it runs in the middle of the navigation.
