`hasMethod(method)` answers whether the signed-in person **signed in with a given method**: `"password"`, `"otp"`,
`"passkey"`, `"phone"` or any name you chose in `setAccess({ methods })`. It is reactive. It lets you ask for a stronger
sign-in before a sensitive action ("re-enter with a passkey to change your payout account").

## When to use

- Showing a different prompt depending on how the person signed in, or asking to step up before a risky screen.
- Requiring a method as part of a screen's access rule: `<Gate method="passkey">` or `denied({ method })`, which also
  handle the "not signed in" case.
- Permissions or roles: `can()`, `hasRole()`.

## How it works

It reads the `methods` list of the access state (a reactive signal) and returns `true` if it contains the name. Pass an
**array** to ask for **any of** them (`hasMethod(["passkey", "otp"])`). Before `setAccess()` or after `setAccess(null)`
the list is empty, so the answer is `false`. The names are yours: March gives them no meaning, so keep them consistent
between the code that calls `setAccess` and the code that asks. They can be narrowed for type safety through
`AccessRegister`.

## Parameters

- `m` — a method name or an array of names (any of).

## Returns

`boolean`.

## Example

```tsx
import { setAccess, hasMethod } from "march/data";

setAccess({ user: { id: 1 }, methods: ["password"] });

export function PayoutSettings() {
  return (
    <section>
      <h2>Payout account</h2>
      {() => hasMethod("passkey")
        ? <button>Change account</button>
        : <p>Sign in again with a passkey to change this.</p>}
    </section>
  );
}
```

## Common mistakes

- Expecting "all of": an array means **any** of the names.
- Checking it for a person who is not signed in: `false` there; use `signedIn()` or `denied()` for the reason.
- Believing it proves anything to the server: it is client state.
