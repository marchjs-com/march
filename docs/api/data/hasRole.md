`hasRole(role)` answers whether the signed-in person holds a given **role**, such as `"admin"` or `"editor"`. Roles are
the broad labels you gave in `setAccess({ roles })`. It is reactive: in JSX, a `computed` or an effect it follows
`setAccess()`.

## When to use

- A decision that is truly about the kind of user ("admins see the settings link").
- A fine-grained action ("may edit this post"): prefer a permission, `can("posts.edit")`, so the rule does not break
  when you add a new role.
- The explanation of why access failed, or several conditions at once: `denied({ role, perm })`.
- Showing a block: `<Can role="admin">`.

## How it works

It reads the access state's `roles` list and returns `true` if the person holds the role. Pass an **array** for **any
of** several roles (`hasRole(["admin", "owner"])`). There is no "all of" form: combine calls with `&&`. Without a signed-in
user (before `setAccess`, or after `setAccess(null)`) the list is empty and the answer is `false`. Roles are plain strings
you choose; they can be narrowed by declaring `AccessRegister`.

To read the primary (first) role instead, use `role()`.

## Parameters

- `r` — a role name or an array of role names (any of).

## Returns

`boolean`.

## Example

```tsx
import { setAccess, hasRole } from "march/data";

setAccess({ user: { id: 3, name: "Bo" }, roles: ["editor"] });

export function Menu() {
  return (
    <nav>
      <a href="/posts">Posts</a>
      {/* the link appears only for admins or owners, and follows setAccess() */}
      {() => (hasRole(["admin", "owner"]) ? <a href="/settings">Settings</a> : null)}
    </nav>
  );
}
```

## Common mistakes

- Expecting an array to mean "all": it means any.
- Hard-coding many role names across the app: check a permission instead.
- Using it as the only protection: the server must check too.
