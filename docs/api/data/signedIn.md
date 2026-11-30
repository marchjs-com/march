`signedIn()` returns `true` while a user is signed in, as far as March has been told: the `user` you passed to
`setAccess()` is not `null`. It is reactive, so a menu or a button that reads it flips between "Sign in" and "Sign out"
the moment you call `setAccess()` again.

## When to use

- Switching UI between signed-in and signed-out states: header buttons, a welcome message, a "your cart" link.
- A requirement of a named permission, role or method: `<Can>`, `<Gate>` or `denied()`, which include the sign-in check.
- Real authentication: that is your server's job. March only keeps the answer you give it.

## How it works

`signedIn()` is `!!access().user`: truthy `user` object means signed in. Calling `setAccess({ user: { … } })` signs the
app in; `setAccess(null)` or `setAccess({ user: null })` signs it out. Roles, permissions and methods are separate
lists: a person can be signed in with no roles at all, and a state with `roles` but no `user` counts as signed out.

## Returns

`boolean`.

## Example

```tsx
import { setAccess, signedIn, access } from "march/data";

async function signIn() {
  const res = await fetch("/api/session", { method: "POST" });
  const { user, roles, perms } = await res.json();
  setAccess({ user, roles, perms, methods: ["password"] });
}
function signOut() { setAccess(null); }

export function Header() {
  return (
    <header>
      {() => (signedIn()
        ? <button on:click={signOut}>Sign out {String(access().user?.name)}</button>
        : <button on:click={signIn}>Sign in</button>)}
    </header>
  );
}
```

## Common mistakes

- Reading it once outside JSX: the value is a snapshot; read it where it is tracked.
- Passing `roles` without `user` and expecting `signedIn()` to be true.
- Forgetting to restore the state at start-up (reload): call `setAccess` again once your session check finishes.
