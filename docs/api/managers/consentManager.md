`consentManager` is the manager handle behind `consent`: the object that creates, configures and shuts down the one
consent instance. App code almost always uses `consent` (the methods) and `configureConsent()` (the options) instead;
`consentManager` is for tests, devtools and code that needs the lifecycle itself.

## When to use

- In a test, to start from a clean state: `consentManager.dispose()` between cases.
- To ask whether the manager has been started yet (`alive()`), or to read the merged options (`config()`).
- To use `consentManager.get()` when you need the real instance rather than the forwarding `consent` object.
- For everything else: `consent` for decisions and `configureConsent` for options.

## How it works

Every March manager is made with `defineManager(name, create, defaults)` and has the same handle:

- `name` — `"consent"`.
- `get()` — the instance, created now if it does not exist (this emits a `consent:start` event). Reading it inside a
  binding tracks a version signal, so bindings follow a re-created instance.
- `alive()` — is an instance alive?
- `config()` — the current options merged with the defaults.
- `configure(partial)` — merges options and disposes a live instance; the next `get()` builds a new one. This is what
  `configureConsent()` calls.
- `dispose()` — removes the listeners and forgets the instance (emits `consent:dispose`). The stored decision stays in
  storage, so the next start reads it again.

## Example

```ts
import { consentManager } from "march/managers";

// A test: start from nothing between cases
afterEach(() => {
  consentManager.dispose();
  localStorage.clear();
});

consentManager.configure({ version: "test", storage: null }); // keep the record in memory only
console.log(consentManager.alive()); // false until something calls get() or uses consent
console.log(consentManager.config().maxAgeDays); // 365
```

## Common mistakes

- Holding on to the result of `get()`: after a `configure()` it points at a disposed instance. Use `consent`, which
  always forwards to the current one.
- Calling `dispose()` in app code to "log the visitor out": it does not remove the stored decision; use
  `consent.withdraw()` for that.
