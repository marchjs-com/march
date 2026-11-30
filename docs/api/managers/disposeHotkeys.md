`disposeHotkeys()` shuts the hotkey manager down. The manager listens to the keyboard once for the whole page and runs
the shortcut bindings you registered with `hotkeys.bind(...)`. `disposeHotkeys()` stops listening and **removes every
binding and scope**. It returns nothing.

## When to use

- Test clean-up: bindings from one test must not fire in the next.
- Replacing the whole shortcut set (a different keymap after sign-in, a mode switch), then binding the new ones.
- Changing `sequenceTimeout`: **configureHotkeys** disposes for you, so call it before binding.

## How it works

It removes the `keydown` listener from the document, cancels a half-typed sequence (such as the first "g" of "g h"),
and empties the lists of bindings and entered scopes. Bindings are stored inside the instance, so after dispose nothing
matches until you call `hotkeys.bind(...)` again on the new one. The `off` functions returned earlier are harmless
leftovers. Bindings made in a component with `bind` are removed with that component anyway.

## Example

```ts
import { hotkeys, disposeHotkeys } from "march/managers";

hotkeys.bind("mod+k", openSearch, { description: "Search" });
console.log(hotkeys.list().length);   // 1

disposeHotkeys();                     // Ctrl/Cmd+K does nothing now
console.log(hotkeys.list().length);   // 0

function installKeymap() {            // call after sign-in
  hotkeys.bind("mod+k", openSearch, { description: "Search" });
}
```

## Common mistakes

- Calling `configureHotkeys` after binding: it silently clears the bindings.
- Thinking bound shortcuts return after dispose: they do not; register again.
