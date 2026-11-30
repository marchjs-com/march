`disposeConsent()` shuts the consent manager down. The consent manager records which cookie / privacy categories the user
accepted (analytics, marketing, third party…) and gates code on it. `disposeConsent()` detaches its listeners and forgets
the instance. It returns nothing and does **not** withdraw consent.

## When to use

- Test clean-up (together with clearing the storage key `m.consent`).
- Re-creating the manager after the app changed the policy `version` or categories: **configureConsent** does it for you.
- Not for "the user withdrew consent": call `consent.withdraw()`, which removes the stored record and notifies listeners.

## How it works

It removes the cross-tab `storage` listener and clears the registered listeners (`consent.on(...)`), then the instance is
forgotten. The stored record (`localStorage`, key `m.consent` by default) stays untouched, so the next `consent.has(...)`
reads the same decision again. Work started with `consent.whenGranted(cat, start)` is **not stopped** by dispose, because
listeners are only dropped; call the function `whenGranted` returned if the work must end now. Gates created with
`consent.gate(cat, fn)` read the current manager each time, so they keep working with the new instance.

## Example

```ts
import { consent, disposeConsent } from "march/managers";

consent.acceptAll();
console.log(consent.has("analytics"));  // true

disposeConsent();                       // listeners gone, record still in storage

console.log(consent.has("analytics"));  // true: read again from storage by the new instance
```

## Common mistakes

- Expecting `disposeConsent()` to switch off analytics: use `consent.withdraw()` or `rejectAll()`.
- Relying on `whenGranted` cleanup during dispose: it runs on withdrawal, not on dispose.
