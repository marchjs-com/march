`_leave(value)` is a compiler output target for async components, and the partner of `_enter`. The compiler rewrites
`await x` in an `async function Component()` into `_enter(owner, await _leave(x))`. `_leave` wraps the awaited value on
the way out and does nothing to it: it returns `value` unchanged. You never write it.

## Why it exists

The pair marks the two sides of the pause. `_leave` sits right where the function hands control away (inside the
`await`), and `_enter` runs where it takes control back. `_leave` deliberately does not touch the current owner. If it
cleared the owner, a caller who starts an async function without awaiting it would lose its own owner: when the inner
function reaches its first `await`, control returns synchronously to the caller, which must keep running with the
owner it had. Only the continuation (after the await) has to restore its owner, and `_enter` does that.

## How it works

It is the identity function: `_leave(v) === v`. For a promise, `await _leave(promise)` waits as usual. It keeps a stable
place in the generated code so that tools (and future versions) can see where an async component yields.

## Parameters

- `value` — the expression that was awaited (a promise or any value).

## Returns

`value`, unchanged.

## Example

```tsx
// Source: you write plain async/await in a component.
export async function Weather(props: { city: string }) {
  const data = await fetch(`/api/weather?city=${props.city}`).then((r) => r.json());
  return <p>{data.temp}°</p>;
}

// Compiled (simplified):
// async function Weather(props) {
//   const _o = getOwner();
//   const data = _enter(_o, await _leave(fetch(...).then((r) => r.json())));
//   ...
// }
```

## Common mistakes

- Calling `_leave` yourself: it has no effect; write `await`.
- Reading the existence of `_leave` as "the owner is cleared on await": it is not. See `_enter` for what happens
  afterwards.
