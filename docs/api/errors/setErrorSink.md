`setErrorSink(fn)` chooses the function that receives every error passed to `emitError`. March calls it for you:
`errors.install()` sets a sink that feeds the errors collector. You call it yourself only to route low-level errors
somewhere else (a test, a custom collector) or to switch collecting off.

## When to use

- Tests: install a sink that pushes errors into an array, then assert on it, then `setErrorSink(null)`.
- A custom error system that does not use `march/errors`' rules and displays.
- App code with the normal collector: do not use it. `errors.install()` is the supported way, and calling `setErrorSink`
  afterwards **replaces** the collector's sink, which stops `errors` from receiving net and WebSocket failures.

## How it works

There is exactly one sink. `setErrorSink(fn)` stores it, replacing any earlier one; `setErrorSink(null)` removes it so
`emitError` does nothing. The sink is called synchronously with the `AppError` and its return value is ignored. A
sink that throws would break `emitError`'s caller, so keep it safe. `errors.install()` can be called again to put the
collector's sink back.

## Parameters

- `fn` — `(error: AppError) => void`, or `null` to remove the sink.

## Returns

Nothing (`void`).

## Example

```ts
import { AppError, emitError, setErrorSink } from "march/errors";

// collect everything the network layer reports during one test
const seen: AppError[] = [];
setErrorSink((e) => { seen.push(e); });

emitError(new AppError("Timed out", { type: "timeout", source: "net" }));
console.log(seen.length, seen[0]?.type);   // 1 "timeout"

setErrorSink(null);                         // back to silence (or call errors.install() to restore the collector)
```

## Common mistakes

- Replacing the sink in app code and wondering why toasts stopped: the collector's sink is gone; call
  `errors.install()` again, or forward from your sink with `errors.capture(e)`.
- Forgetting `setErrorSink(null)` after a test: later tests see leftovers.
- Putting slow or throwing code in the sink: it runs inside whoever reported the error.
