`isUndeclared(value)` answers one question about a value shown by the debugger: was this name **read before its
declaration ran**? It returns `true` for the special "not yet defined" marker the debugger stores, and `false` for
everything else (including `undefined`).

## When to use

Use it in a custom Scope or Watch panel, next to `accessorKind`, to print a friendly note instead of a confusing value.
The built-in `Debugger` panel shows such names as `‹not yet defined›`.

Application code never needs it. It only matters when you walk the values of a recorded step yourself.

## How it works

JavaScript has a "temporal dead zone": a `let` or `const` exists from the top of its block, but reading it before the
line that declares it throws. When the debugger records a step it reads every name in scope; a name whose declaration has
not run yet cannot be read, so the debugger stores a private marker (a unique symbol) instead of a value. `isUndeclared`
compares a value with that marker.

That is why `undefined` is **not** reported: `let x;` has run and `x` really is `undefined`. Only a name that cannot be
read yet counts.

The scope helper of the session (`session.scope()`) already leaves these names out, so the marker only appears when you
read `StepView.scopes[i].values` directly.

## Parameters

- `v` (`unknown`): a value taken from a step's scopes.

## Returns

`boolean`: `true` only for the "not yet defined" marker.

## Example

```tsx
import { isUndeclared, createDebugSession } from "march/ui";

const session = createDebugSession();

// List the names of the step shown that are declared later in their block.
function notYetDefined(): string[] {
  const step = session.shown();
  if (!step) return [];
  return step.scopes.flatMap((group) =>
    Object.entries(group.values).filter(([, v]) => isUndeclared(v)).map(([name]) => name));
}
```

## Common mistakes

- Treating `undefined` as "undeclared". They are different: only the marker means the declaration has not run.
- Printing the marker with `String(value)` or `JSON.stringify`: a symbol is not useful there. Check with `isUndeclared`
  first and show your own text.
