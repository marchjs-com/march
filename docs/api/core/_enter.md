`_enter(owner, value)` is a compiler output target for async components. When a component is written as
`async function Name() { … await x … }`, the compiler rewrites each `await x` into `_enter(owner, await _leave(x))`
(`owner` being the component's owner, captured at the top with `getOwner()`). `_enter` puts that owner back as the
current owner after the await. You never write it.

## Why it is needed

March tracks "who owns what" in a global variable: the current owner. Components, effects and `onCleanup()` register
themselves with it so that everything is cleaned up when the component goes away. A synchronous function keeps that
variable set for its whole run. An `await` breaks this: the function stops, the rest of the page keeps running, and when
your function resumes in a later microtask the global owner is something else (usually nothing). Without a fix, code
after the `await` would create child components or call `onCleanup()` with no owner, and they would never be cleaned up.

## How it works

`_enter(owner, value)` sets the current owner to `owner`, clears the current listener (the continuation does not track
signals), and returns `value` so the rewritten expression keeps its result. It also schedules a microtask that resets the
owner to `null` if it is still the same, so a continuation cannot leak its owner into unrelated code that runs next.

## Parameters

- `owner` — the component's owner (`Owner | null`), captured before the first await.
- `value` — the awaited result, passed through.

## Returns

`value`, unchanged.

## Example

```tsx
// You write an async component; the compiler adds the owner handling around each await.
export async function User(props: { id: string }) {
  const res = await fetch(`/api/users/${props.id}`);
  const user = await res.json();
  // Here the owner is back: onCleanup and child components belong to this component again.
  onCleanup(() => console.log("User removed"));
  return <h2>{user.name}</h2>;
}
```

Outside a compiled file, do the same by hand with `getOwner()` and `runWithOwner(owner, fn)`.

## Common mistakes

- Using an async component in a file the compiler does not process (plain `.js`): the owner is not restored. Capture it
  with `getOwner()` and use `runWithOwner`.
- Reading signals after an await and expecting them to be tracked: after `_enter` the continuation is untracked. Read
  them before the first await, or move that part into a child component or `computed`.
