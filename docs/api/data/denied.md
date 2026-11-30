`denied(requirement?)` tells you **why** the signed-in person may not do something: it returns the first reason that
fails (`"auth"`, `"method"`, `"role"` or `"perm"`), or `null` when everything is allowed. `can()` only gives yes or no;
`denied()` gives the reason, so a screen can say "sign in", "this needs phone sign-in" or "you need a different role".
`<Can>` and `<Gate>` are built on it.

## When to use

- A custom guard that must explain itself: a route `guard`, a button tooltip, a message.
- Combining permission, role and sign-in method in one check.
- Just a permission yes/no: `can()`; just a role: `hasRole()`.

## How it works

It reads the access state (reactive) and checks the requirement in a fixed order, returning at the first failure:

1. `"auth"` — someone must be signed in. This applies when `auth: true`, or when any of `method`, `role`, `perm` is
   given, unless you pass `auth: false` to skip the sign-in check (public-but-role-aware content).
2. `"method"` — `method` (name or array: any) must be among the person's sign-in methods (`hasMethod`).
3. `"role"` — `role` (name or array: any) must be held (`hasRole`).
4. `"perm"` — `perm` (name, array: any, or predicate) must pass `can()`.

With no requirement, or an empty object, the result is `null`. The `Requirement` type: `{ perm?, role?, method?, auth? }`.

## Parameters

- `req` — the requirement. Default `{}`.

## Returns

`"auth" | "method" | "role" | "perm" | null`.

## Example

```tsx
import { denied } from "march/data";

export function ExportButton() {
  const why = () => denied({ perm: "reports.export", method: "passkey" });
  return (
    <button disabled={!!why()} title={() => ({ auth: "Sign in first", method: "Use a passkey", perm: "Not allowed" } as Record<string, string>)[why() ?? ""] ?? ""}>
      Export
    </button>
  );
}
```

## Common mistakes

- Reading the result as a boolean: `null` means allowed, a string means denied.
- Forgetting that a requirement implies sign-in: pass `auth: false` if signed-out visitors should be checked too.
