`onChannels(pattern, fn, opts?)` listens to many channels with one function: an exact name, a prefix such as
`"cart.*"`, or `"*"` for every message on the current bus. It is the untyped, low-level wildcard listener; with
`defineChannels()` you get a typed version as `ch.on(pattern, fn)`, which is what you normally want.

## When to use

- A logger, an analytics tap or a devtool that must see messages of channels it does not know by name: **onChannels**.
- Messages of a group you declared with `defineChannels`: use that group's typed `ch.on("cart.*", …)`.
- One channel: its own `channel.on(fn)`.

## How it works

`pattern` ending in `*` matches every channel name that starts with the text before the star (`"cart.*"` matches
`cart.changed`; `"*"` matches all). Any other pattern must equal the channel name. `fn` receives a `Message`:
`{ name, payload, from }`, where `from` is `"local"` or `"tab"` (from another tab through a `crossTab` channel).

- It listens on the **current bus**: the nearest `<ChannelScope>` above the calling component, else the app-wide bus.
  Messages of a scoped channel are heard only by wildcard listeners of the same scope.
- It sees messages as they are sent; it is **not** replayed with sticky or kept messages when you subscribe.
- `opts.priority` orders it against other wildcard listeners (higher first); `opts.async` delivers in a microtask.
- It returns an unsubscribe function, and inside a component or effect it is removed with its owner.
- A throwing listener is reported through `setChannelErrorHandler` and does not stop the others.

## Example

```ts
import { onChannels } from "march/channel";

// call it during setup of a component (or at app start): it is removed with the owner
const stop = onChannels("cart.*", (m) => {
  console.log(`[${m.from}] ${m.name}`, m.payload);   // e.g. "[local] cart.changed { count: 3 }"
});

onChannels("*", (m) => analytics.track(m.name));      // every message on this bus
stop();                                               // unsubscribe by hand when you no longer need it
```

## Common mistakes

- Expecting to hear messages from before you subscribed: use a channel's own `on`, which replays sticky messages.
- Calling it from an event handler (no owner): keep the returned function and call it yourself.
- Using it to receive messages of a scoped channel from outside its `<ChannelScope>`: they are on another bus.
