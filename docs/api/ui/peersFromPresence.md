`peersFromPresence(manager)` turns the peers of a PresenceManager into the people a `PresenceStack` draws. A presence
peer has an `id`, a `state` (`"active"`, `"idle"`, `"away"` or `"offline"`) and a free `meta` object; this helper reads
`meta.name`, `meta.src`, `meta.typing`, `meta.activity` and `meta.color` from it and returns plain
`{ id, name, state, src, typing, activity, color }` objects.

## When to use

- You use PresenceManager and want to show or filter its peers yourself (only editors, only people on this page) before
  you pass them to `PresenceStack` as `peers`.
- You only want to show everyone the manager knows: pass the manager itself as `presence` instead; the stack calls this
  helper for you.

## How it works

It calls `manager.peers()` once and maps each peer. A missing `meta.name` falls back to the id, a missing `activity`
becomes `null`, `typing` becomes a boolean. Because it reads `peers()`, calling it inside a computed or an effect makes
that computation follow the manager.

## Parameters

- `manager` — anything with a `peers()` method returning `{ id, state, meta? }[]` (a PresenceManager).

## Returns

An array of `PresencePeer` objects, in the manager's order.

## Example

```tsx
import { PresenceStack, peersFromPresence } from "march/ui";
import { presence } from "march/managers/presence";

const editors = () => peersFromPresence(presence()).filter((p) => p.activity === "editing");
<PresenceStack peers={editors} max={3} />;
```

## Common mistakes

- Putting the name somewhere else than `meta.name`: the stack then shows ids. Publish `{ name, src }` in your own meta.
- Calling it once outside a computation: you get a snapshot; wrap it in a function so the stack follows changes.
