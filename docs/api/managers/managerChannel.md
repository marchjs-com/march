`managerChannel` is the one channel on which every March manager reports what it does: a session starting, a permission
changing, a quota being blocked, a command finishing. Each message is a `ManagerMessage`:
`{ manager, type, detail, topic, at }`, where `topic` is `"<manager>:<type>"` (for example `"session:expire"`) and `at`
is `Date.now()` when it was emitted. It is a normal March channel, so anything that works on a channel (`on`, `once`,
`last`) works here.

## When to use

- You want one place that sees everything: a devtools panel, an audit trail, an analytics bridge. Listen to
  `managerChannel` once and filter by `topic`.
- You only care about some events: use `onManager("session:*", fn)`, which is this channel plus a topic filter and
  returns `off`.
- You care about a single manager: `managerChannelOf("undo")` carries only that manager's events.

## How it works

Managers never take callbacks. When a manager does something worth reporting it calls `emit(manager, type, detail)`
(app code uses `publisher("name")` for its own managers), and `emit` publishes twice: to `managerChannel` and to
`managerChannelOf(manager)`. Every manager also reports `start` when its instance is first created and `dispose` when it
is shut down or re-configured. Listeners are isolated: a listener that throws never breaks the manager.

The channel is created with `replay: 50`: it remembers the last 50 messages, so a listener that subscribes late (a
devtools panel opened after startup) can ask for them with `{ replay: true }`. Without that option a listener only sees
new messages, and `onManager` skips replayed ones unless you pass `replay: true`.

## Example

```ts
import { managerChannel } from "march/managers";

// Log everything the managers do, including the last 50 events that happened before this line.
const off = managerChannel.on(
  (m) => console.log(new Date(m.at).toISOString(), m.topic, m.detail),
  { replay: true },
);

// Stop listening (a listener created inside a component is removed with the component).
off();
```

## Common mistakes

- Listening to `managerChannel` for one manager and filtering by hand: `onManager("perf:*", fn)` or
  `managerChannelOf("perf")` is shorter.
- Expecting the history on a plain `on(fn)`: replay is opt-in.
- Putting heavy work in the listener: it runs synchronously inside the manager's call.
