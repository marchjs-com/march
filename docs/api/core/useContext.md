`useContext(ctx)` reads the value that the nearest component above you gave to a context, or the context's default when
nobody did. It is how a deeply nested component gets the theme, the current user or an API client without every parent
passing it along as a prop.

## When to use

- A component needs something a distant ancestor provides (`<ThemeCtx.Provider value=…>` or `provide(ThemeCtx, …)`).
- A library part (a Tab inside Tabs) looks up its parent's state.
- A value that varies per call and is known by the caller: a normal prop is simpler.
- Global app state: a module-level signal or store needs no context unless different subtrees need different values.

## How it works

`useContext` starts at the **current owner** (the component or effect that is running) and walks up the parent owners
until one has a value for `ctx.id`; it returns that value. If none does, it returns `ctx.defaultValue` (the argument of
`context(default)`, `undefined` if you gave none). Nothing is subscribed: the lookup is done once, right now, and the
result is whatever was provided. For changing values, the provider should provide a signal and you call it:
`const theme = useContext(ThemeCtx); … {theme()}`.

It must run while an owner exists: at the top of a component, in an effect, or inside `runWithOwner`. In an event
handler that fires later, or after an `await` in a non-compiled function, the owner is gone and you only get the
default; read the context at the top and use the result in the handler.

## Parameters

- `ctx` (`{ id: symbol; defaultValue: T }`): a context made with `context()`.

## Returns

`T`: the nearest provided value, else the default.

## Example

```tsx
import { context, useContext } from "march";

type User = { name: string; admin: boolean } | null;
// the value is a getter so consumers stay live when the user changes
export const UserCtx = context<() => User>(() => null);

function Avatar() {
  const user = useContext(UserCtx);          // read at setup, once
  return <span class="avatar">{user()?.name ?? "Guest"}</span>;
}

function App(props: { $user: () => User }) {
  return <UserCtx.Provider value={props.$user}>
    <header><Avatar /></header>
  </UserCtx.Provider>;
}
```

## Common mistakes

- Reading inside a click handler and getting the default: read it in the component body and keep the result.
- Expecting `useContext` to re-run when the provider's value changes: provide a signal or an object of signals.
- Forgetting the default: `context<T>()` gives `undefined`; guard for it or pass a default value.
- Looking for a provider in a sibling or a child: it only searches upward.
