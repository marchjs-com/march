`access()` returns the app's current **access state**: who is signed in and what they are allowed to do. It is a
reactive function, so anything in JSX, a `computed` or an effect that reads it updates when you call `setAccess()` again
(after sign-in, sign-out or a token refresh). It is the raw object behind `can()`, `hasRole()`, `signedIn()`, `<Can>` and
`<Gate>`, which are what most code uses.

## When to use

- You need the whole picture: the `user` object (to show a name or avatar), the lists of `roles`, `perms` and
  `methods`, or the free-form `meta` you stored.
- A yes/no question: use the helpers instead (`can("users.edit")`, `hasRole("admin")`, `signedIn()`).
- Hiding a part of the screen: `<Can>`; protecting a whole screen: `<Gate>`.
- Remember: this only decides what to **show**. The server must enforce the real rules.

## How it works

March keeps one signal with the state. `setAccess(input)` replaces it as a whole (frozen copy; roles, perms and methods
become arrays), and `access()` reads that signal. Before `setAccess()` is ever called, and after `setAccess(null)`, the
state is empty: `user: null`, empty `roles`, `perms`, `methods`, and `meta: {}`.

The returned `AccessState` has:

- `user` — whatever you passed (`{ id, name, … }`) or `null` when signed out.
- `roles` — role names. The first one is the "primary" role (`role()`).
- `perms` — permission names; `"*"` grants every permission.
- `methods` — how the person signed in (`"password"`, `"otp"`, `"passkey"`, `"phone"`, any name you choose).
- `meta` — anything else you want to carry along.

## Returns

`AccessState` (read-only).

## Example

```tsx
import { setAccess, access } from "march/data";

// after your sign-in call succeeds
setAccess({
  user: { id: 7, name: "Ada" },
  roles: ["editor"],
  perms: ["posts.edit"],
  methods: ["password"],
});

export function Greeting() {
  // re-renders the text when setAccess() is called again
  return <p>{access().user ? `Hello ${String(access().user?.name)}` : "Please sign in"}</p>;
}
```

## Common mistakes

- Mutating the returned object: it is frozen; call `setAccess` with a new one.
- Trusting it for security: anyone can change client state; check permissions on the server.
- Forgetting to call `setAccess(null)` on sign-out: the old permissions stay.
