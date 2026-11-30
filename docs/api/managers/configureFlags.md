`configureFlags` declares your feature flags: the named switches that turn features on and off without a new release.
The flags manager (`flags()`) answers "is `newCheckout` on for this person?" from rules you write here: a fixed
value, a percentage of users, a condition, or A/B variants. Call it once at start-up with the full flag table.

## When to use

- Roll a feature out gradually (`{ percent: 25 }`), hide unfinished work in production, run an A/B test, or let
  support turn something on for one device.
- To change flags while the app runs, do not reconfigure: use `flags().load(values)` for values from your server and
  `flags().override(name, value)` for a local test switch.

## How it works

`configureFlags(config)` merges the options and disposes the live manager; the next `flags()` call builds a new one.
A flag's value comes from, in this order: a local override, a remote value from `load()`, then its rule. Rules:

- `true` / `false` — fixed.
- `{ percent: 25 }` — on for 25 of every 100 users. The user id and the flag name are hashed to a number from 0 to 99,
  so the same person always lands in the same bucket. `salt` changes the bucket without renaming the flag.
- `{ when: () => … }` — on while the function returns true; it can read signals, so the flag is reactive.
- `{ variants: { control: 50, annual: 50 } }` — the weights add up to 100; the person gets one variant name.

An unknown flag is `false`. In markup, `<section feature:newCheckout>` shows the element only while the flag is on.

## Parameters

- `config.flags` — `Record<string, FlagRule>`, the table above. Default `{}`.
- `config.user` — `() => string`, a stable id for rollouts. Default: a random id saved in local storage.
- `config.overrideKey` — storage key for overrides, or `null` to not keep them. Default `"flags.override"`.

## Returns

Nothing (`void`).

## Example

```ts
import { configureFlags, flags } from "march/managers";

configureFlags({
  user: () => session.userId,
  flags: {
    newCheckout: { percent: 25 },
    darkCharts: true,
    pricing: { variants: { control: 50, annual: 50 } },
  },
});

flags().load(await net.get("/flags")); // remote values win over the rules
// <section feature:newCheckout>…</section>
```

## Common mistakes

- Variant weights that do not add to 100: a person past the total gets the first variant.
- Using a random id for `user` on each load: the person would switch buckets on every visit.
- Reconfiguring to flip a flag: it throws away the values from `load()`; use `override()` or `load()`.
