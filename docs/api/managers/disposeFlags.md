`disposeFlags()` shuts the feature flag manager down. The flag manager decides which features are on for this user (fixed
values, gradual rollout, A/B variants, remote values, local overrides). `disposeFlags()` forgets the loaded state and
returns nothing.

## When to use

- Test clean-up: remote values from one test must not influence the next.
- Reloading the flag set after a sign-in: dispose, then `flags().load(...)` with the new user's values.
- Changing the rules, the user id source or the override key: **configureFlags** disposes for you.

## How it works

The flag manager attaches no listeners or timers, so dispose only drops the instance. What is lost: the remote values you
passed to `load(...)` and the record of which flags were already "exposed" to analytics (so `flags:exposure` fires again
for the next first read). What survives: the rules from `configureFlags`, local overrides saved under `overrideKey`
(default `flags.override`) in storage, and the stored random user id. The next `flags()` call rebuilds the manager from
them. `<div feature:name>` bindings read the manager through its accessor and follow the new instance.

## Example

```ts
import { flags, configureFlags, disposeFlags } from "march/managers";

configureFlags({ flags: { newCheckout: false } });
flags().load({ newCheckout: true });          // remote value wins over the rule
console.log(flags().on("newCheckout"));       // true

disposeFlags();                               // remote values forgotten

console.log(flags().on("newCheckout"));       // false: back to the rule
```

## Common mistakes

- Expecting overrides to vanish: they are saved in storage; use `flags().clearOverrides()`.
- Forgetting to call `load(...)` again after a dispose: the flags fall back to their rules.
