`accessorKind(value)` tells you whether a value that the debugger kept is a **signal** or a **computed value**. It
returns `"signal"`, `"computed"` or `null`. It is a small helper for code that shows values taken from a `DebugSession`,
for example a custom Scope or Watch panel.

## When to use

Use it when you render the values of a recorded step (`session.current()?.scopes`, `session.watchValue(id)`) and want to
show a signal differently from a plain function. The built-in `Debugger` panel uses it to print `signal → 3` instead of
`ƒ anonymous()`.

You do not need it in normal application code. To read a live signal you simply call it (`$count`, or `count()`); it
only exists for the *kept copies* the debugger makes.

## How it works

When a step is recorded, the debugger copies the values in scope. A signal or computed value cannot be copied as a plain
object, so it is turned into a small accessor that returns the value it had **at that step** and carries a hidden
marker. `accessorKind` reads that marker:

- `"signal"`: the original had a `set`, so the copy still has a `set` that writes the live signal.
- `"computed"`: a read-only derived value.
- `null`: anything else (a normal function, an object, a number). A function that was never recorded by the debugger
  returns `null` too, even if it is a signal in your code.

## Parameters

- `v` (`unknown`): any value. Non-functions return `null` at once.

## Returns

`string | null`: `"signal"`, `"computed"` or `null`.

## Example

```tsx
import { accessorKind, type DebugSession } from "march/ui";

// Show one scope value as a short label in a custom panel.
function label(session: DebugSession, name: string): string {
  const value = session.scope()[name];
  const kind = accessorKind(value);
  // The accessor returns the value the signal had at the step shown.
  return kind ? `${kind} → ${JSON.stringify((value as () => unknown)())}` : String(value);
}
```

## Common mistakes

- Passing a live signal from your own code and expecting `"signal"`: only values copied by a debug session carry the
  marker, so a live signal gives `null`.
- Calling the kept accessor to "update the UI": it returns the old value of that step. Use `.set` only when you really
  want to change the live signal.
