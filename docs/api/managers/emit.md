`emit(manager, type, detail?)` is how a manager tells the rest of the app that something happened: a session expired, a
layer opened, a tab became the leader. The event goes to a shared `managers` channel and to a channel of that manager
only, so anything (a toast, a log, devtools, your analytics) can listen without the manager knowing who listens.

You normally do not call `emit` in app code. It is the building block the built-in managers use, exported so that a
manager you write with `defineManager` reports the same way.

## When to use

- Inside your own manager, for every state change another part of the app might care about.
- Not as a general event bus between components: use a `channel` from `march/channel` (or a signal) for that.
- To receive events, use `onManager("session:*", fn)` or `managerChannelOf("undo").on(fn)`, not `emit`.

## How it works

One call publishes two messages:

- on `managers` (`managerChannel`) a message `{ manager, type, detail, topic: "<manager>:<type>", at: Date.now() }`. The
  last 50 are kept, so a listener that starts late can still see them (`onManager(..., { replay: true })`).
- on `managers.<manager>` (`managerChannelOf(manager)`) a message `{ type, detail }`. The `detail` key is left out when
  `detail` is `undefined`.

A listener that throws never breaks the manager: the whole call is wrapped in `try/catch` and the error goes to
`console.error`. `emit` returns nothing and never throws.

## Parameters

- `manager` — the manager's name, for example `"cart"`. It becomes the first half of the topic.
- `type` — what happened, for example `"add"`. Use short lower-case words.
- `detail` — optional data that describes the event. Keep it small and serialisable.

## Returns

`void`.

## Example

```ts
import { defineManager, emit, onManager } from "march/managers";

const cart = defineManager("cart", () => {
  const items: string[] = [];
  return {
    add(id: string) {
      items.push(id);
      emit("cart", "add", { id, count: items.length }); // topic "cart:add"
    },
  };
}, {});

// anywhere else: the listener goes away with the component that owns it
onManager("cart:*", (m) => console.log(m.topic, m.detail));

cart.get().add("sku-1");
```

## Common mistakes

- Emitting a name that does not match the manager's `defineManager` name: listeners filtering by that manager will miss it.
- Putting large objects or DOM nodes in `detail`: it is kept in the replay buffer.
- Relying on the event for control flow. Emitted events are notifications; the caller does not wait for listeners.
