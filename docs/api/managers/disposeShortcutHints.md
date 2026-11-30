`disposeShortcutHints()` turns the shortcut hint manager off: the "hold Alt" badges disappear, the `?` help shortcut is
unbound and the key listeners are removed. A later call to `shortcutHints.visible()` (or any other method) starts a new
instance.

## When to use

- In tests, so a pending hold timer or the help binding does not leak into the next case.
- When the app switches the feature off at run time, for example after the user disables "show shortcuts" in settings.
  Combine it with `configureShortcutHints({ holdKey: null, helpKey: null })` if it must stay off; otherwise the next
  use of `shortcutHints` starts it again.
- To apply new options you do not need it: `configureShortcutHints` already disposes a live instance.

## How it works

The manager is a lazily created singleton. Disposing runs the instance's cleanup: it cancels the pending hold timer,
removes the `keydown` and `keyup` listeners on `document` and the `blur` listener on the window, removes the `?` binding
from `hotkeys`, then sets `visible()` and `helpOpen()` to `false`. After that the instance is forgotten and
`shortcut-hint:dispose` is emitted on the `managers` channel.

The drawing part, the `<ShortcutHints />` component, only reads state from the manager through `shortcutHints`, so a
mounted component attaches to the new instance when the manager is used again; it does not have to be remounted.

## Returns

`void`.

## Example

```tsx
import { shortcutHints, configureShortcutHints, disposeShortcutHints } from "march/managers";

// a settings switch: off removes the listeners, on starts the manager again with the normal options
export function setHints(on: boolean): void {
  if (on) {
    configureShortcutHints({ holdKey: "Alt", helpKey: "?" });
    shortcutHints.visible(); // first use creates the instance
  } else {
    disposeShortcutHints();
    configureShortcutHints({ holdKey: null, helpKey: null }); // stay off if something asks again
  }
}
```

## Common mistakes

- Disposing and expecting it to stay off. Any later use of `shortcutHints` recreates it; set `holdKey: null` and
  `helpKey: null` to disable the triggers for good.
- Reading `visible()` after a dispose to check "is it off". Reading it starts the manager again.
