`Can` shows its children **only when the signed-in person meets a requirement**: a permission, a role or a sign-in
method. When they do not, nothing is drawn, or the `fallback` you give. It is how you hide buttons, menu items and
panels a person is not allowed to use, so the screen does not offer actions that would be refused.

## When to use

- Hiding or swapping a **part** of a screen: a delete button, an admin menu entry, a "Upgrade" nudge.
- A condition inside code (`disabled={!can("x")}`): the function `can()`.
- A **whole screen** that needs an explanation of what is missing: `Gate`, whose fallback receives the reason.
- Remember: it only decides what to show. Enforce the same rule on the server.

## How it works

`Can` returns a function that March runs in a live region. Inside, it calls `denied({ perm, role, method })`, which reads
the access state, so the region redraws when `setAccess()` is called again. With no requirement at all it always shows
the children.

- All given requirements must hold together: the checks run in the order *signed in*, *method*, *role*, *permission*.
- Because at least one requirement is set, a person who is **not signed in** is always denied.
- Denied: the `fallback` is shown. If `fallback` is a function with no parameters it is called and its result is shown;
  otherwise the value is used as it is. No fallback means nothing.
- Allowed: the children are shown. They are created again each time the region flips from denied to allowed.

## Props

- `perm` — a permission name, an array (any of them) or a predicate `(access) => unknown`; see `can()`.
- `role` — a role name or an array (any of them).
- `method` — a sign-in method name (`"password"`, `"phone"`) or an array (any of them).
- `fallback` — what to show when denied: a node, or a function with no parameters returning one.
- `children` — what to show when allowed.

## Example

```tsx
import { setAccess, Can } from "march/data";

setAccess({ user: { id: 1, name: "Ada" }, roles: ["editor"], perms: ["posts.edit"] });

export function PostToolbar() {
  return (
    <div>
      <Can perm="posts.edit"><button>Edit</button></Can>
      <Can role={["admin", "owner"]} fallback={<span class="m-muted">Admins only</span>}>
        <button>Delete</button>
      </Can>
    </div>
  );
}
```

## Common mistakes

- Using `Can` to protect data: the server must check too.
- A fallback function with parameters: `Can` does not call it with the reason; use `Gate` for that.
- Expecting several props to mean "any": `perm`, `role` and `method` must all be satisfied.
