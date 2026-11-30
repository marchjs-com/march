`patch(node, partial)` changes several fields of a store at once. It **merges** `partial` into `node` (nested plain
objects are merged key by key) and does all the writes inside one `batch`, so subscribers run once after the last
write, not after each field. It returns `node`.

## When to use

- Loading a server response into an existing store: `patch(settings, response)`.
- Updating several fields that belong together (a form reset, "apply preset") without intermediate renders.
- A single field: assign it, `s.name = "x"`.
- Replacing an array or a whole object on purpose: assign it, `s.items = []`; `patch` replaces arrays too, but it
  does so key by key, see below.

## How it works

For every key of `partial`, `patch` looks at the current value in the store:

- if the new value **and** the current one are plain, non-array objects, it merges them recursively;
- otherwise (a number, a string, an array, a `Date`, `null`, a key that does not exist yet) it **assigns** the new value,
  replacing what was there. Arrays are replaced, never merged item by item.

Keys missing from `partial` are left alone; `patch` never deletes. Because every assignment goes through the store's
proxy, only the fields whose value really changed notify their readers (equal values are skipped), and listeners from
`subscribe` / `on` receive the changes together as one batch. The current values are read untracked, so calling `patch`
inside an effect does not make that effect depend on the store.

## Parameters

- `target` (`T extends object`): a store or a nested node of one (`cart.shipping`).
- `partial`: an object with the fields to set. Typed as `Partial<T>`; extra keys are accepted so you can add fields.

## Returns

`target`, the same node, for chaining.

## Example

```tsx
import { store, patch } from "march";

const profile = store({
  name: "Ada",
  prefs: { theme: "light", density: "cozy", tags: ["a", "b"] },
});

// only prefs.theme changes: density stays "cozy"; tags is replaced as a whole
patch(profile, { prefs: { theme: "dark", tags: ["c"] } });

// a nested node works too
patch(profile.prefs, { density: "compact" });

// subscribers see one batched change
profile.prefs.theme;   // "dark"
```

## Common mistakes

- Expecting `patch(s, { items: [x] })` to append to an array: it replaces it. Use `s.items.push(x)`.
- Trying to remove a key with `patch(s, { old: undefined })`: that sets the value to `undefined`; the key stays. Use
  `delete s.old`.
- Passing a store from somewhere else as `partial` hoping to link them: values are copied in, not connected.
