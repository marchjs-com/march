`flags()` returns the app's feature flags: named switches that decide at run time whether a feature is on, without a new
release. A flag can be a fixed value, a percentage rollout ("25 % of users"), an A/B experiment with named variants, a
condition you compute, or a value that comes from your server. You can also force a flag on your own device for testing.

## When to use

- Ship code dark and turn it on later, or only for some users: `flags().on("newCheckout")`.
- Run an experiment: `flags().variant("pricing")` returns `"control"`, `"annual"` and so on.
- Let QA or a developer force a flag locally: `flags().override("newCheckout", true)`.
- For permissions ("is this user allowed?") use the access API; for user settings use `persisted()`. A flag is a
  product switch, not a security check.

## How it works

Configure the rules once with `configureFlags({ flags, user, overrideKey })`; `flags()` then returns the single instance.
For each name the value is the first of these that exists:

1. a local **override** (`override(name, value)`), kept in local storage under `overrideKey` (default `"flags.override"`,
   with the storage prefix) so it survives reloads;
2. a **remote** value loaded with `load({ name: value })`;
3. the **rule**: `true` / `false`; `{ percent: n }` (on for users whose stable bucket 0..99 is below `n`);
   `{ when: () => boolean }` (computed each read, so signals inside make it reactive);
   `{ variants: { control: 50, annual: 50 } }` (a variant by bucket; weights are percentages that should add to 100).

The bucket comes from a hash of the flag name (or `salt`) and the user id, so the same person always gets the same answer.
The id is `user()` from the config, or a random id stored in local storage. An unknown flag is `false`.

Reads are reactive: `on()`, `value()`, `variant()` and `list()` update bindings when an override or remote value changes.
The first read of each flag emits a `flags:exposure` event (name, value, source) that analytics can listen to. The
template attribute `feature:name` shows an element only while the flag is on (`feature:name={false}` while off,
`feature:name="annual"` for a variant).

## Methods

- `on(name)` — `true` when the value is `true` or a variant other than `"off"` or `"control"`.
- `value(name)` — `true`, `false` or the variant name.
- `variant(name)` — the value as a string.
- `override(name, value | null)` — force a value here; `null` removes the override. `clearOverrides()` removes all.
- `load(values)` — set remote values; replaces the previous remote set.
- `list()` — every flag as `{ name, value, source: "rule" | "remote" | "override", rule }`, for an admin panel.
- `user()` — the id used for rollouts.

## Example

```tsx
import { flags, configureFlags } from "march/managers";

configureFlags({
  user: () => currentUser().id,
  flags: {
    newCheckout: { percent: 25 },
    searchV2: { when: () => hasRole("beta") },
    pricing: { variants: { control: 50, annual: 50 } },
  },
});

export function Checkout() {
  return (
    <>
      <section feature:newCheckout>New checkout</section>
      <section feature:newCheckout={false}>Old checkout</section>
      <If when={() => flags().variant("pricing") === "annual"}>
        <p>Pay yearly and save 20 %</p>
      </If>
    </>
  );
}
```

## Common mistakes

- Using a flag for security. A user can set an override in their own browser; check permissions on the server.
- Variant weights that do not add up to 100: the leftover users get the first variant.
- Changing `user` between sessions: a new id moves people into a different bucket and they see a different variant.
