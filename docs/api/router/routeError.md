`routeError(error, retry)` builds the default "this page could not be loaded" view that the router shows when a page,
layout or lazy chunk fails to load or throws while it is created. It returns a ready DOM element: an alert box with the
message "This page could not be loaded.", the error's own message underneath, and a "Try again" button that calls the
`retry` function you pass.

## When to use

The router already calls it for you: every outlet level has its own error boundary, so a failing page shows this view
while the layout around it (menu, header) stays alive and clickable. In app code you rarely call it yourself. Reach for
it when you build your own boundary or wrapper and want the same look and wording as the router's:

- A `wrap` function on `<Router>` that catches errors of its own.
- A custom screen that should fall back to the standard message for unknown failures.

To design the whole error experience instead, wrap the risky part in a `Try` with your own `fallback`.

## How it works

It is a plain function, not a component: it creates the element immediately with `h(...)` and returns it. The texts go
through March's `t` tagged template, so they follow the active language. The element has `role="alert"` (screen readers
announce it), the classes `m-error m-route-error` and a secondary small button (`m-btn m-btn-secondary m-btn-sm`). The
message line is `error.message` if the error has one, otherwise `String(error)`.

## Parameters

- `e` — the error (any value; an `Error`, a string, a rejected value).
- `retry` — called when the person presses "Try again". The router's own use reloads the current route; yours decides
  what retrying means.

## Returns

An `Element` (a `div`).

## Example

```tsx
import { routeError } from "march/router";
import { Try } from "march";

export function Widget(props: { children: unknown }) {
  let $attempt = 0;
  // a boundary of your own that reuses the router's error look
  return (
    <Try fallback={(e: unknown, reset: () => unknown) => routeError(e, () => { $attempt++; reset(); })}>
      {props.children}
    </Try>
  );
}
```

## Common mistakes

- Forgetting `retry` does something useful: the button only calls your function.
- Expecting a thrown error to reach it automatically in your own code: only the router's levels use it by default.
