`publisher(name)` returns a small function that reports events for one manager: `publisher("undo")("change", detail)`.
It is how a manager that you write yourself (or a component library) joins the same event system the built-in managers
use, so devtools, `onManager` and `managerChannelOf` see its events too.

## When to use

- You are writing a manager with `defineManager` and want it to report moments such as `"change"`, `"error"` or
  `"blocked"`.
- In app code that only reacts to events you do not need it; use `onManager` or `managerChannelOf` instead.

## How it works

`publisher(name)` returns `(type, detail?) => emit(name, type, detail)`. The event goes to the `managers` channel with
the topic `"<name>:<type>"` and to `"managers.<name>"` with `{ type, detail }`. A listener that throws is caught and
logged, never thrown into your code. The module also re-exports `managerChannelOf` and the `ManagerChannelMessage` type,
so a manager file can import both from one place.

## Parameters and returns

- `name`: the manager's name (the same string you give `defineManager`).
- Returns `(type: string, detail?: unknown) => void`.

## Example

```ts
import { publisher, defineManager } from "march/managers";

const pub = publisher("cart");

// A tiny manager: one instance, created on first use, reporting "add" events.
const manager = defineManager("cart", () => {
  const items: string[] = [];
  return {
    add(id: string) { items.push(id); pub("add", { id, count: items.length }); },
    dispose() { items.length = 0; },
  };
}, {});

manager.get().add("sku-1"); // managers channel: topic "cart:add"
```

## Common mistakes

- Using a name different from the manager's: the events then arrive under another topic.
- Emitting huge objects as `detail`: it is kept in the 50-message replay buffer.
