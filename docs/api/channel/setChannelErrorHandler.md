`setChannelErrorHandler(fn)` chooses where errors thrown by channel listeners go. A listener that throws never stops the
other listeners of the same message; the error is handed to this function instead, together with the channel name and
the scope, so you can log it, show a toast or send it to an error tracker. Pass `null` to remove the handler.

## When to use

- You want listener errors reported in one place with the channel they came from: **setChannelErrorHandler** at app
  start. The `march/errors` module can plug in here for you.
- Without a handler the error is passed to the listener's own error boundary (`catchError` / `<Try>`) when the listener
  was created inside one, otherwise it is rethrown in a microtask so it appears in the console and window `error`
  events. That is a reasonable default for small apps.

## How it works

There is one handler for the whole app; setting it replaces the previous one. When a listener throws, March calls
`fn(error, { channel, scope })`: `channel` is the channel name and `scope` the label of the bus (`"app"` for the
app-wide one, a `<ChannelScope>` label otherwise). If the handler itself throws, that second error goes to the default
path above. The same path reports a `crossTab` message that cannot be cloned and the "emits in a loop" error (more
than 100 nested emits).

## Example

```ts
import { setChannelErrorHandler } from "march/channel";

setChannelErrorHandler((error, { channel, scope }) => {
  console.error(`listener of "${channel}" (${scope}) failed`, error);
  errorTracker.capture(error, { channel, scope });   // your own reporting
});

// later, in a test, to see errors again
setChannelErrorHandler(null);
```

## Common mistakes

- Expecting a throwing listener to cancel `emit()`: the emit finishes and the remaining listeners still run.
- Throwing from the handler to "propagate": the error falls to the default path, not out of `emit()`.
- Installing it late: errors that happened before it was set went to the default path.
