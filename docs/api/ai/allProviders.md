`allProviders()` returns every provider `march/ai` knows right now: the built-in `PROVIDERS` first, then the custom
ones registered with `registerProvider` (or loaded from the user's saved settings by `aiKeys`). Use it, not
`PROVIDERS`, whenever you list providers for the user, because only this list includes the ones the user added.

## When to use

- A provider picker, a key manager, a "which providers have keys" table: **allProviders()**.
- Only the fixed, shipped table (for a CSP list of known origins): `PROVIDERS`.
- One provider by id: `provider(id)`.

## How it works

Each call builds a new array (`[...PROVIDERS, ...custom]`), so it is a snapshot: it does not update when a provider is
registered later. Call it again when you render, or after `registerProvider` / `aiKeys.addProvider`. The order is
stable: built-ins in table order, then custom providers in the order they were registered. The same order is used by
`aiKeys.list()` to sort keys.

## Example

```tsx
import { allProviders } from "march/ai";

function ProviderPicker(props: { onPick: (id: string) => void }) {
  // built-in and user-added providers, read when the component is created
  const list = allProviders();
  return <select on:change={(e) => props.onPick((e.target as HTMLSelectElement).value)}>
    <For each={list}>{(p) => <option value={p().id}>{p().name}</option>}</For>
  </select>;
}
```

## Common mistakes

- Keeping the array in a module constant: it will miss providers registered afterwards. Call it where you render.
- Mutating the result to add a provider: it is a copy; use `registerProvider`.
- Assuming custom providers have a `keyUrl` or `models`: they have an empty `keyUrl` and no suggested models.
