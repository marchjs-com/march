`can(perm?)` answers "is the signed-in person allowed to do this?" with `true` or `false`. It checks a permission against
the access state you gave to `setAccess()`. It is reactive: call it inside JSX, a `computed` or an effect and the result
follows sign-in, sign-out and permission changes.

## When to use

- A condition in code or JSX: `disabled={!can("users.edit")}`, `<If when={can("billing.view")}>…</If>`.
- Showing or hiding a block with a fallback: the `<Can>` component reads better.
- Also checking roles or sign-in methods, or learning **why** it failed: `denied({ perm, role, method })`.
- Remember it hides UI only; the server decides.

## How it works

`perm` can be:

- a **string**: the permission name (`"users.edit"`), allowed when the access state's `perms` list contains it;
- an **array**: allowed when **any** of the names is held (`["posts.edit", "posts.admin"]`);
- a **function** `(access) => unknown`: called with the full access state; any truthy result allows (use it for rules like
  "owners only": `(a) => a.user?.id === post.ownerId`);
- empty (`undefined`, `null`, `""`, `[]`): nothing is required, so the result is `true`.

If the state's `perms` contains `"*"`, every string or array check passes (a predicate is still run). Because `can` reads
the access signal, a call in a reactive place re-runs on `setAccess()`. It does not require the person to be signed in
by itself: with nobody signed in `perms` is empty, so named permissions fail.

## Parameters

- `perm` — the requirement described above. Default: none (always `true`).

## Returns

`boolean`.

## Example

```tsx
import { setAccess, can } from "march/data";

setAccess({ user: { id: 1 }, perms: ["posts.edit"] });

export function PostActions(props: { post: { id: number; ownerId: number } }) {
  return (
    <div>
      <button disabled={!can("posts.edit")}>Edit</button>
      {/* a predicate gets the whole access state */}
      <button disabled={!can((a) => a.user?.id === props.post.ownerId)}>Delete</button>
    </div>
  );
}
```

## Common mistakes

- Calling `can("x")` once at the top of a component and expecting updates: use it where it is tracked (JSX).
- Passing an array and expecting **all**: arrays mean **any**.
- Treating `can()` as security.
