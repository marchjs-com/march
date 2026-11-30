`Try` is March's **error and loading boundary**. Whatever is inside it, if it throws while being created or running, or an
`async` component inside it fails, `Try` catches it and shows a fallback instead of breaking the page. It also decides
what the person sees while an `async` component inside is still waiting for its data. Put one around a part of the page
that can fail on its own (a widget, a route, a list loaded from a server) so that one failure does not take everything
down.

## When to use

- Around anything that fetches or computes in `async` components: `<Try loading={<Skeleton />}><Report /></Try>`.
- Around a piece you do not fully control (plugin content, user-written templates, a chart) so a crash stays local.
- Around a whole page or app shell as the last line of defence, with a friendly error screen and a retry button.
- Data from `query()`: it has its own `loading()` / `error()` state; use that when you only need one request's state.
- A condition you expect (an empty list, a missing user): that is `<If>` or `<Switch>`, not an error.

## How it works

`Try` returns a live region. Its content is created inside an error-catching owner:

1. **Normal state:** the children are created. An error thrown while creating them, or later by an effect or computed
   belonging to them, or reported by an `async` component's rejected promise, goes to the nearest boundary above it:
   this one.
2. **On error:** the error is stored (and logged with `console.error` unless `log={false}`), the region re-evaluates, the
   **whole subtree of children is disposed** (listeners, effects, cleanups) and the fallback is drawn.
3. **Reset:** a function `fallback` gets `(error, reset)`. Calling `reset()` clears the error and the children are created
   again from scratch (new state).
4. **Loading:** while `loading` is given, every `async` component, and the first value of an `async function*`, inside shows
   it instead of the default spinner. Without `loading`, the default is a small spinner (`.m-loading`, `role="status"`). Its screen-reader label is the
   English word "Loading" in every locale (it is part of the smallest bundle, which carries no translations): give
   `loading` your own node, such as `<Loader />` (translated) or `` <p>{t`Loading orders…`}</p> ``, to have it read in the
   app's language.

If no `fallback` is given, a default box (`.m-error`, `role="alert"`) shows the error message and a **Retry** button (the
button text is translated into the page's language; give your own `fallback` for other wording or branding). Errors in event handlers are not
caught: they run outside the component tree, so handle them where they happen (`try / catch`) or use `action` (shows
an error toast) or `mutation` (`.error()`).

## Props

- `fallback`: what to show on error: a node, text, or a function `(error, reset) => content`. Default: the built-in error
  box with a Retry button.
- `loading`: what to show while async children are pending: a node, text or a function. Default: the built-in spinner.
- `log` (`boolean`, default `true`): `false` stops the `console.error` call for caught errors.
- `children`: the guarded content.

## Example

```tsx
import { Try } from "march";

// an async component: it awaits its data before it returns anything to draw
async function Orders(props: { customerId: string }) {
  const res = await fetch(`/api/orders?customer=${props.customerId}`);
  if (!res.ok) throw new Error(`Orders failed (${res.status})`);
  const orders: { id: number; total: number }[] = await res.json();
  return <ul>{orders.map((o) => <li>#{o.id}: {o.total}</li>)}</ul>;
}

function Profile(props: { id: string }) {
  return <section>
    <h2>Orders</h2>
    <Try
      loading={<p>Loading orders…</p>}
      fallback={(err, retry) => (
        <div role="alert">
          <p>Could not load orders: {(err as Error).message}</p>
          <button on:click={retry}>Try again</button>
        </div>
      )}>
      <Orders customerId={props.id} />
    </Try>
  </section>;
}
```

## Common mistakes

- Expecting `Try` to catch a failing click handler: it only sees errors in rendering, effects, computeds and async
  components.
- Sharing state between the `Try` and its children and expecting it to survive a retry: children are rebuilt; keep state
  outside the boundary.
- Wrapping every tiny element: a fallback for each one is noise. Choose meaningful units.
- Forgetting `loading` and wondering where the spinner comes from: the default spinner is used for any async component.
