`setAccess(input)` tells March **who is signed in and what they may do**. You call it after sign-in, after sign-out and
after a token refresh. Everything else in the access helpers (`can`, `hasRole`, `hasMethod`, `signedIn`, `role`, `denied`,
`<Can>`, `<Gate>`) reads what you set here and updates on its own when you call it again.

## When to use

- Right after your sign-in call (or session check on start-up) succeeded: pass the user and their grants.
- On sign-out: `setAccess(null)`.
- When permissions change while the app is open (an upgrade, a role change).
- It does **not** log anyone in or talk to a server. Authentication and the real permission checks are the server's job.

## How it works

It replaces the whole state at once, with a frozen copy. Input fields:

- `user` — any object describing the person (`{ id, name, … }`); `null` or missing means signed out.
- `roles` — role names. The first is the primary role.
- `perms` — permission names; `"*"` grants every permission.
- `methods` — how they signed in (`"password"`, `"otp"`, `"passkey"`, …).
- `meta` — anything else (plan, tenant id).

`roles`, `perms` and `methods` may be any iterable (arrays, Sets); they are copied to arrays. Missing fields become empty.
Calling `setAccess(null)` or `setAccess(undefined)` resets to the empty state. There is no merge: each call replaces
everything, so pass the full picture each time.

To get type-checked names, declare them once:
`declare module "march/data" { interface AccessRegister { perms: "users.edit" | "users.view"; roles: "admin" | "editor" } }`.

## Parameters

- `v` — `AccessInput | null | undefined`.

## Returns

`void`.

## Example

```ts
import { setAccess } from "march/data";
import { clearCache } from "march/data";

export async function onSignedIn(session: { user: { id: number; name: string }; roles: string[]; perms: string[] }) {
  setAccess({ ...session, methods: ["passkey"], meta: { plan: "pro" } });
}

export function onSignedOut() {
  setAccess(null); // every Can / Gate / can() updates
  clearCache();    // and forget the previous person's data
}
```

## Common mistakes

- Calling it with only the changed field: it replaces everything.
- Forgetting it on page load: after a reload the state is empty until you restore it.
- Believing client-side checks protect data: they only decide what to show.
