`role()` returns the signed-in person's **primary role**: the first entry of the `roles` list you gave to
`setAccess()`, or `null` when there is none (nobody signed in, or an empty list). It is reactive. Use it when you want
to show or branch on one label, such as a "Admin" badge next to a name.

## When to use

- Displaying the role, or choosing a dashboard by it: `role() === "admin"`.
- Asking whether the person has **a** role among several: `hasRole("editor")`. A person with roles
  `["editor", "admin"]` has `role()` equal to `"editor"` but `hasRole("admin")` is true.
- Fine-grained decisions: permissions with `can()`.

## How it works

It reads `state().roles[0] ?? null` from the access signal. Order therefore matters: put the main role first when you
call `setAccess({ roles: ["admin", "billing"] })`. Because it reads the signal, using `role()` in JSX or a `computed`
updates after the next `setAccess()`.

## Returns

`string | null`.

## Example

```tsx
import { setAccess, role } from "march/data";

setAccess({ user: { id: 1, name: "Ada" }, roles: ["admin", "billing"] });

export function UserBadge() {
  // "admin" now; null after setAccess(null)
  return <span class="m-badge">{() => role() ?? "guest"}</span>;
}
```

## Common mistakes

- Using `role() === "admin"` to see if a user is an admin when they may hold several roles: use `hasRole("admin")`.
- Relying on the order of roles that come from the server without sorting them first.
- Treating the result as security: the server decides.
