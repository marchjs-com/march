`defineChannels(spec)` declares all the channels of an app in one object and returns them as a typed group. Every name
and payload type lives in one file (usually `channels.ts`), so sending a wrong name or a wrong payload is a compile
error, and a typo cannot silently create a new channel. The group also has a typed `on("cart.*", …)` for listening to
several channels at once.

## When to use

- An app with more than a couple of channels, or channels shared between teams or modules: **defineChannels**.
- A single, local channel: `channel()` is enough.

## How it works

`spec` maps each channel name to `of<Payload>(options)`. The function returns an object where each name is a channel
(`ch["cart.changed"].emit(…)`, `.on(…)`, `.once()`, `.last()`…, exactly like `channel()`), plus one extra member:

- `ch.on(pattern, fn, opts?)` listens to a pattern: an exact name, `"prefix.*"` or `"*"`. The pattern is checked
  against the declared names, and `fn` receives a `Message` — `{ name, payload, from }` — whose type is the union of the
  matching channels, so `if (m.name === "cart.changed")` narrows `m.payload`. It returns the unsubscribe function and is
  removed with the owning component.
- The wildcard listener runs on the current bus (the nearest `<ChannelScope>`, else the app-wide one). It receives
  messages as they happen; it is not replayed with sticky values.
- Channel names are the keys, so they are the same strings that show up in `channelDevtools`.

## Example

```ts
// channels.ts
import { defineChannels, of } from "march/channel";

export const ch = defineChannels({
  "cart.changed": of<{ count: number }>({ sticky: true }),
  "cart.cleared": of<void>(),
  "auth.signedOut": of<{ reason: "manual" | "expired" }>({ crossTab: true }),
});

// anywhere else
ch["cart.changed"].emit({ count: 3 });              // ch["cart.changed"].emit({ cnt: 3 }) is a compile error
ch.on("cart.*", (m) => {                             // m: the cart.changed message or the cart.cleared message
  if (m.name === "cart.changed") console.log(m.payload.count);
});
```

## Common mistakes

- Spreading `ch` into another object: `on` is a property of the group, and the channels are its other properties.
- Expecting `ch.on("cart.*")` to receive the sticky value on subscribe: use the channel's own `on` for replay.
- Declaring the same name with different options in two places: the first declaration wins and a warning is logged.
