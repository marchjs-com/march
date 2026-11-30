`_resetRouter()` puts the router back to its start-up state. It exists for tests: after one test has called
`createRouter()`, the next test can begin with a clean router instead of inheriting listeners, cached pages and the old
address. It is not for application code.

## When to use

- Between tests (`afterEach(_resetRouter)`) of code that uses the router, in a test runner with a DOM.
- Never in an app. To replace the router, call `createRouter()` again: it disposes the old one itself. To stop it,
  use the `dispose()` that `createRouter()` returns.

## How it works

It disposes the current router (removes the `popstate`, `hashchange` and `beforeunload` listeners), forgets it, empties
the `beforeLeave` checks and the cache of loaded page modules, cancels a navigation in progress, and resets the signals
to `path() === "/"`, an empty query and hash, no match, no "slow navigation" flag, no pending navigation, no open modal
and empty named outlets. After it, `route()` is `null` and `navigate()` throws "call
createRouter() first" until a new router is created.

It does not touch the real browser address or history, and does not undo `setHeadHandler` / `setNavigationWrapper`. In tests that depend on those, set them again.

## Example

```ts
import { afterEach, test, expect } from "vitest";
import { createRouter, navigate, route, _resetRouter, memoryHistory } from "march/router";

afterEach(_resetRouter);

test("navigates to a user", async () => {
  createRouter({ history: memoryHistory("/"), routes: { "/": { component: () => null }, "/users/:id": { component: () => null } } });
  await navigate("/users/42");
  expect(route()?.params.id).toBe("42");
});
```

## Common mistakes

- Calling it in production code to "restart" the router: use `createRouter()` or `dispose()`.
- Using the real browser history in tests and expecting `_resetRouter()` to reset it: use `memoryHistory()` there.
