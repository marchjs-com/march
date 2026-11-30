`managerChannelOf(name)` returns the channel one manager publishes to: `"managers.<name>"`. A message there is just
`{ type, detail }` (no manager name or topic, because the channel already says which manager it is). The channel is
created the first time you ask for it and the same object is returned afterwards, so you can call it from anywhere.

## When to use

- You follow one manager and want its events without a topic filter: `managerChannelOf("session")`.
- You need the typed channel API (`on`, `once`, `last`) for a single manager.
- To see every manager, use `managerChannel`; to match by pattern (`"session:*"`) use `onManager`.

## How it works

Every `emit(manager, type, detail)` also sends `{ type }` (or `{ type, detail }` when there is a detail) to
`managerChannelOf(manager)`. Unlike `managerChannel`, this per-manager channel keeps no replay buffer, so a listener sees
only messages sent after it subscribed. Asking for a name no manager uses yet is harmless: you get an empty channel that
will receive events if such a manager ever starts.

## Parameters and returns

- `name`: the manager name as it appears in `manager.name` (`"session"`, `"undo"`, `"rate"`, `"shortcut-hint"`, ...).
- Returns a `Channel<ManagerChannelMessage>`; `on(fn)` returns `off`.

## Example

```ts
import { managerChannelOf } from "march/managers";

// React to the signed-in session ending, in this tab or another one.
managerChannelOf("session").on((m) => {
  if (m.type === "expire" || m.type === "end") location.assign("/login");
});
```

## Common mistakes

- Using the topic form (`"session:expire"`): on this channel the message holds only `type`.
- Expecting events from before you subscribed: only `managerChannel` replays.
