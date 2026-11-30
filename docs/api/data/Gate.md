`Gate` guards a **whole screen or section**: it shows its children when the requirement is met, and otherwise calls
your `fallback` with the **reason** and the requirement so you can tell the person what is missing ("sign in", "this
screen needs phone sign-in", "you need the admin role"). It is `Can` with an explanation.

## When to use

- A page or panel that is entirely off limits without a condition: billing, admin, a section that needs a stronger
  sign-in method.
- Small bits (a button, a menu item) that simply disappear: `Can` (or `can()`).
- Blocking navigation before the page loads: a route `guard` (use `denied()` in it).
- It only hides UI; enforce the same rule on the server.

## How it works

`Gate` returns a function March runs in a live region. It builds a requirement from the props, asks `denied(requirement)`,
and redraws when the access state changes.

- Not denied: the `children` are shown.
- Denied: if `fallback` is a function it is called as `fallback(why, requirement)` (any function, whatever its
  parameters); otherwise the value itself is shown; no fallback means nothing.
- `why` is `"auth"` (nobody signed in), `"method"`, `"role"` or `"perm"`, checked in that order, so you can offer the
  right next step (a sign-in button, a "switch to passkey" prompt, a "request access" link).
- Signed-out visitors are denied as soon as any requirement is set. `auth` lets you require sign-in alone (`auth`), or
  skip the sign-in check (`auth={false}`).

## Props

- `perm` — permission name, array (any of) or predicate `(access) => unknown`.
- `role` — role name or array (any of).
- `method` — sign-in method name or array (any of).
- `auth` — `true` requires a signed-in user even with no other requirement; `false` skips the sign-in check.
- `fallback` — content, or `(reason, requirement) => content`.
- `children` — the guarded content.

## Example

```tsx
import { Gate } from "march/data";
import { Link } from "march/router";

export function BillingPage() {
  return (
    <Gate
      perm="billing.view"
      method="passkey"
      fallback={(why) => (
        why === "auth" ? <p>Please <Link href="/login">sign in</Link>.</p>
        : why === "method" ? <p>Billing needs passkey sign-in.</p>
        : <p>You do not have access to billing.</p>
      )}
    >
      <h1>Billing</h1>
    </Gate>
  );
}
```

## Common mistakes

- Treating the fallback as a place for redirects: redirect from a route `guard`.
- Using it for tiny elements: `Can` is lighter and has no reason parameter.
- Assuming the server is protected too.
