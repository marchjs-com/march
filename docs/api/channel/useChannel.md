`useChannel(ch)` returns a copy of a `scoped` channel that is bound to the `<ChannelScope>` of the component you call it
in. Use it when a scoped channel will be used later, from an event handler, a timer or a promise, where March can no
longer tell which scope the code belongs to.

## When to use

- A channel declared with `scoped: true`, used in a component that sits inside a `<ChannelScope>` (or called
  `channelScope()`), and sent or heard from a click handler, `setTimeout`, `await`…: **useChannel**.
- An app-wide channel (no `scoped`): not needed; the handle you already have works everywhere.

## How it works

A scoped channel finds its message line when it is used, by looking at the nearest scope of the *running component*.
Code that runs later (events, timers, after an `await`) has no running component, so such a call would silently fall
back to the app-wide bus and the widget would talk to every copy of itself. `useChannel(ch)` does the lookup once,
during setup, and returns a channel that always uses that scope. Without a scope above, or for a channel that is not
`scoped`, it is bound to the app-wide bus, so calling it is harmless.

The result is an ordinary `Channel`: `emit`, `on`, `once`, `last`, `history`, `toSignal`, `listeners`.

## Example

```tsx
import { channel, useChannel, ChannelScope } from "march/channel";

const saved = channel<{ id: string }>("editor.saved", { scoped: true });

function Editor(props: { id: string }) {
  const here = useChannel(saved);                       // bound now, during setup
  here.on((p) => console.log("saved in this editor:", p.id));
  // later, in an event handler: `saved.emit(...)` would hit the app-wide bus, `here.emit(...)` stays in the scope
  return <button on:click={() => here.emit({ id: props.id })}>Save</button>;
}

const App = () => <div>
  <ChannelScope><Editor id="a" /></ChannelScope>
  {/* does not hear editor "a" */}
  <ChannelScope><Editor id="b" /></ChannelScope>
</div>;
```

## Common mistakes

- Calling `useChannel` inside the click handler: it is too late; call it during setup.
- Using the module-level `saved` directly in handlers of scoped widgets: it reaches the app-wide bus.
