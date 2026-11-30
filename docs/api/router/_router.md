`_router` is the router's internal state object. It is exported only so that the router's own lazy modules
(`router/extras.ts` and the named-outlets module) can reach the same state across file boundaries. It is not public API
and its shape can change in any release.

## When to use

Never in application code. Use the public functions instead:

- the current route: `route()`, `path()`, `params()`, `query()`, `hash()`;
- a busy flag: `navigating()`; the current navigation's abort signal: `navigationSignal()`;
- going somewhere: `navigate()`, `back()`, `openOutlet()`, `closeModal()`;
- reacting to changes or blocking them: `onRouteChange()`, `beforeLeave()`.

## How it works

It is a plain object holding the router's singleton parts: the signals `S` (path, search, hash, match, pending,
modal target and named-outlet slots, the current `AbortController`), helpers (`slot`, `matchRoute`, `loadRoute`,
`matchTo`, `stripBase`, `pageKey`), the default views (`notFoundComp`, `forbiddenComp`, `routeError`), the set of
`beforeLeave` checks (`leaveGuards`) and `depth()` of the outlet whose content changed last. The router modules that were
split out to keep the start-up chunk small read and write these through it. Because there is one router per page,
there is one such state per page; `_resetRouter()` clears it for tests.

## Example

```ts
// Library-internal code only. In an app, use the public functions:
import { route, path } from "march/router";

effect(() => console.log("now on", path(), route()?.route.pattern));
```

## Common mistakes

- Reaching into `_router.S` from an app: a rename in a later release will break it, and writing to those signals
  bypasses guards, history and scroll handling.
