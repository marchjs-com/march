`<Await>` shows the result of a promise in your UI. While the promise is pending it shows a loading view; when it
resolves it shows your content with the value; when it rejects it shows an error view (or hands the error to the nearest
`<Try>`). It saves you the three-signal dance (`loading`, `data`, `error`) you would otherwise write for every fetch.

## When to use

- One value that arrives later (a fetch, a lazy import, a database read), and you want to describe loading and failure in
  place: **Await**.
- A component whose whole body depends on data: make the component `async` and put a `<Try loading={…}>` above it. The
  nearest `<Try>` shows its loading view until the component's promise settles.
- A stream of values (a clock, progress): an `async function*` generator component.

## How it works

`<Await>` creates one internal state (`pending`, `ok` with the value, or `err`) and one effect that runs
`props.for`.

1. The effect reads `props.for`. If it is a function (a signal, a computed or any function) it is called, and the
   signals it reads become dependencies. Anything else is used as it is.
2. It sets the state to `pending` and waits for the result (`Promise.resolve(p)`, so a plain value also works; it moves
   on at the next microtask).
3. When it settles, the state becomes `ok` or `err`, and the region redraws: `children`, `catch` or `loading`.

If `for` changes (its signals changed, or you pass a different promise), the old wait is abandoned: the effect re-runs, the
state goes back to `pending`, and a late answer from the old promise is ignored. This makes `for={() => fetchUser($id)}`
safe against out-of-order responses.

The `children` and `catch` content is created untracked under the component's owner. `children` can be a function
`(value) => content` or fixed content; `catch` is `(error) => content` or fixed content. If a function is passed that is a
signal or computed it is treated as content to render, not called with the value.

## Props

- `for` — the promise, or a value / signal / function that returns one. Required. A new promise restarts the wait.
- `loading` — what to show while pending: content, or a function returning content. Default: nothing.
- `catch` — what to show on rejection: content or `(error) => content`. Without it the error is reported to the nearest
  `<Try>` (and, with none, to the console as an uncaught error) and nothing is rendered.
- `children` — content, or `(value) => content`, shown once the promise resolves.

## Example

```tsx
import { Await, Try } from "march";

async function loadUser(id: string) {
  const res = await fetch(`/api/users/${id}`);
  if (!res.ok) throw new Error("User not found");
  return res.json() as Promise<{ name: string; email: string }>;
}

export function Profile(props: { id: string }) {
  return (
    <Await
      for={() => loadUser(props.id)}
      loading={<p>Loading…</p>}
      catch={(error) => <p role="alert">Could not load: {(error as Error).message}</p>}
    >
      {(user) => <section><h2>{user.name}</h2><p>{user.email}</p></section>}
    </Await>
  );
}
```

When `props.id` changes, `loadUser` is called again and the loading view shows until the new user arrives.

## Common mistakes

- Passing the promise creation as a value in a component that re-renders: `for={loadUser(id)}` is evaluated once when the
  component runs; write `for={() => loadUser(id)}` if it must follow signals.
- Forgetting that there is a short pending state even for a resolved promise: the loading view may flash. Keep `loading`
  light, or render nothing.
- Using `children` as `{user.name}` instead of a function: the value is only available inside `(value) => …`.
