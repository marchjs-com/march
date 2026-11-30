`DEV` is the switchboard for March's **development warnings**. March checks for common mistakes while you develop (for
example "you wrote a signal inside a `computed`" or "`onCleanup` was called outside a component") and reports them
through `DEV.warn`. `DEV` lets you turn those reports off or send them somewhere else, such as your own logger or a test
that must fail on any warning.

## When to use

- A test should fail when March warns: `DEV.warn = (...args) => { throw new Error(args.join(" ")); }`.
- A noisy third-party area warns and you want silence while you fix it: `DEV.enabled = false`.
- Warnings should go to your error reporter in a staging build.
- You do not need it in ordinary app code; leave the defaults.

## How it works

`DEV` is a plain object with two fields:

- `enabled` (`boolean`, default `true`) — when `false`, March skips the warnings that are guarded by it.
- `warn(...args)` — the function that receives a warning. The default is `console.warn("[march]", ...args)`. Replace it
  to redirect warnings; it is read each time, so assigning a new function takes effect at once.

Production builds go further: the March build plugin (`march build` and the CDN build) defines `globalThis.__MARCH_DEV__`
as `false`, and every development-only block (the warnings, argument checks, component names on errors) is **removed
from the bundle**. `DEV` still exists there but nothing calls it, so it costs nothing and changing it has no effect.
Where `__MARCH_DEV__` is unset (a script tag, tests, the dev server) the checks are kept.

Not everything uses `DEV.enabled`: some checks only test `__MARCH_DEV__`, and hard errors (for example an invalid
custom element name) throw regardless.

## Example

```ts
import { DEV } from "march";

// in a test setup file: any March warning fails the test that caused it
DEV.warn = (...args: unknown[]) => {
  throw new Error(`March warned: ${args.map(String).join(" ")}`);
};

// or: quiet while you migrate old code, then turn it back on
DEV.enabled = false;
// ...
DEV.enabled = true;
```

## Common mistakes

- Setting `DEV.enabled = false` in production code to "hide" warnings: they are already gone from production builds.
- Replacing `DEV.warn` with a function that does not accept extra arguments: March passes a message and often a value.
- Using warnings as application logic: they exist only in development and their wording can change.
