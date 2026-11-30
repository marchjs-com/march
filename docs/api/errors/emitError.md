`emitError(error)` hands an `AppError` to whoever collects errors, if anyone does. It is the one-way pipe that lets
low-level code (the network layer, WebSockets) report problems **without importing the whole `march/errors` module**.
In app code you normally call `errors.capture(e)` instead, which does more (normalize, de-duplicate, show, report).

## When to use

- You write a library or a transport that should report failures to the app's collector but must stay small: import
  `AppError` and `emitError` from `march/errors` (or the lightweight module that exports them) and call `emitError`.
- App code: use `errors.capture(e)`; it also accepts any thrown value and extra context.
- To handle an error yourself and tell no one: do not call it.

## How it works

The module keeps one private **sink** function. `emitError(e)` calls it with the error, or does nothing when no sink is
installed. `errors.install()` installs a sink that calls `errors.capture`, so from then on everything emitted is
normalized, de-duplicated, shown by the rules and reported. Before `install()` (or after `setErrorSink(null)`) emitted
errors are dropped silently. `emitError` never throws and returns nothing; it also does not change the error.

`march/net` calls it for every request that finally fails (unless the request has `report: false`), and managed
WebSockets call it with `warning` severity when a connection drops unexpectedly.

## Parameters

- `e` — an `AppError`. Build one with `new AppError(message, { type, status, source, context, … })` or
  `AppError.from(anything)`.

## Returns

Nothing (`void`).

## Example

```ts
import { AppError, emitError } from "march/errors";

// inside a small reusable helper that should not depend on how the app shows errors
export async function loadAvatar(url: string): Promise<Blob | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new AppError(`Avatar failed (${r.status})`, { status: r.status, source: "manual", severity: "warning" });
    return await r.blob();
  } catch (e) {
    emitError(AppError.from(e, { source: "manual", severity: "warning" }));   // the app decides what the user sees
    return null;
  }
}
```

## Common mistakes

- Expecting something to show up before `errors.install()` ran: with no sink the error vanishes.
- Passing a plain `Error` or string: the parameter is an `AppError`; wrap it with `AppError.from(e)`.
- Calling it and also `errors.capture` for the same error: it is then handled twice (the collector ignores the same
  object it has already seen, but a second wrapped copy would count again).
