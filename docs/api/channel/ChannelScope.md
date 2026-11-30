`<ChannelScope>` gives everything inside it a private message bus. Channels declared with `scoped: true` and used below it
have their own listeners, their own sticky values and their own history, so two copies of the same widget on one page
(two chat panels, two editors) do not hear each other. It is `channelScope()` written as a component, for a subtree.

## When to use

- A widget that is rendered several times and uses channels internally: wrap each copy in **ChannelScope**, mark the
  channels `scoped: true`.
- One global conversation for the whole app: do not scope; use ordinary channels.
- Inside a component's setup, without an extra element: call `channelScope()` instead.

## How it works

The component runs `channelScope(label)` and then returns its `children` (it adds no element). The new bus is provided
through context, so it reaches the whole subtree, including components created later.

- A `scoped` channel resolves to the nearest scope above the code that uses it; outside any scope it uses the
  app-wide bus. Channels that are not `scoped` ignore scopes.
- Scopes nest: the innermost one is used. A scope does not see the messages of its parent's bus.
- Code that runs after setup (events, timers) must use `useChannel(ch)` to stay in its scope.
- Wildcard listeners (`ch.on("*")`, `onChannels`) also belong to the scope they are created in.

## Props

- `label` — a name for the scope, shown in devtools (`channelDevtools` traffic: the `scope` of each message). Default
  `"scope 1"`, `"scope 2"` … by creation order.
- `children` — the content, or a function with no parameters that returns it. The function form runs after the scope
  exists, so it is the safest place to create the components that listen.

## Example

```tsx
import { ChannelScope, channel, useChannel } from "march/channel";

const typing = channel<{ who: string }>("chat.typing", { scoped: true });

function ChatPanel(props: { room: string }) {
  const here = useChannel(typing);
  here.on((p) => console.log(`${p.who} is typing in ${props.room}`));
  return <input on:input={() => here.emit({ who: "me" })} />;
}

const App = () => <>
  <ChannelScope label="room-a"><ChatPanel room="a" /></ChannelScope>
  <ChannelScope label="room-b"><ChatPanel room="b" /></ChannelScope>
</>;
```

## Common mistakes

- Forgetting `scoped: true` on the channel: it stays app-wide and both panels still hear each other.
- Sending from an event handler with the module-level channel instead of `useChannel(ch)`.
