`channelScope(label?)` starts a private message bus for the component that calls it. From that point on, channels
declared with `scoped: true` that are used inside this component and everything it renders have their own listeners,
sticky values and history. It is the function form of `<ChannelScope>`: choose it when the component already has a
setup body and you do not want an extra wrapper in the markup.

## When to use

- A widget that can appear several times on one page and talks to itself through channels: call **channelScope()** at
  the top of its setup.
- A subtree you want to scope from outside, in JSX: `<ChannelScope>`.
- Channels that should be shared by the whole app: no scope, and no `scoped` option.

## How it works

It provides a new bus through context (`provide`) for the current owner, so it must run during a component's setup,
not later in an event handler. `label` names the bus in devtools; the default is `"scope 1"`, `"scope 2"`… by order of
creation. It returns nothing.

- Only channels with `scoped: true` look for a scope; others always use the app-wide bus.
- Calling it twice in the same component replaces the bus for what is created after the second call.
- Scopes nest; the nearest one above the code using the channel wins, and parent buses are not heard.
- Code that runs outside setup (handlers, timers) should hold a bound channel from `useChannel(ch)`.

## Example

```tsx
import { channel, channelScope, useChannel } from "march/channel";

const opened = channel<{ id: string }>("panel.opened", { scoped: true });

function Panel(props: { id: string }) {
  channelScope(`panel ${props.id}`);                 // everything below shares this private bus
  const bus = useChannel(opened);                    // use the bound one in handlers
  bus.on((p) => console.log("opened inside this panel:", p.id));
  return <div>
    <button on:click={() => bus.emit({ id: props.id })}>Open</button>
    {/* Child's scoped channels belong to the same scope */}
    <Child />
  </div>;
}
function Child() {
  opened.on((p) => console.log("child heard", p.id)); // setup time: resolves to the panel's scope
  return <span />;
}
```

## Common mistakes

- Calling it outside component setup (in a handler, at module level): it has no owner to attach the bus to.
- Placing it after the children that use the channel were already created: they were created on the outer bus.
- Forgetting `scoped: true` on the channel.
