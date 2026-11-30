`of<Payload>(options?)` declares one channel inside `defineChannels()`: it states the type of the message and how the
channel behaves. It does not create or send anything by itself; it is the right-hand side of one line in the channel
list: `"cart.changed": of<{ count: number }>({ sticky: true })`.

## When to use

Only inside `defineChannels({ … })`. For a standalone channel use `channel<Payload>(name, options)`, which takes the
same options.

## How it works

The type parameter is the payload: `of<{ id: string }>()`, or `of<void>()` for an event without data (its `emit()`
takes no argument). The default is `void`. The options object is stored as given and used when the channel is created:

- `sticky` — keep the last message; a listener that subscribes later receives it at once.
- `replay: n` — keep the last n messages and give them oldest first to a late listener.
- `crossTab` — also deliver to the other tabs of this origin (payload must be structured-cloneable).
- `async` — deliver in a microtask instead of during `emit()`.
- `scoped` — use the nearest `<ChannelScope>`'s own bus; outside a scope the app-wide bus.

## Example

```ts
import { defineChannels, of } from "march/channel";

export const ch = defineChannels({
  "toast.show": of<{ text: string }>(),                    // plain event
  "theme.changed": of<"light" | "dark">({ sticky: true }),   // late listeners get the current theme
  "editor.saved": of<void>({ scoped: true }),                // each editor instance has its own
  "session.ended": of<void>({ crossTab: true }),             // every open tab hears it
});
```

## Common mistakes

- Calling `of()` outside `defineChannels` and expecting a channel: it returns only a description.
- Choosing `sticky` for something that is not a "latest value": an old message replayed to a new listener can be
  surprising for one-shot events like `toast.show`.
- Forgetting `<void>` and then writing `emit()` with no argument: the payload type defaults to `void`, so this works;
  but a typed payload requires you to pass it.
