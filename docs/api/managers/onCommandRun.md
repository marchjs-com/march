`onCommandRun(fn)` registers a history hook on the command manager: `fn` is called after every command run that finished
successfully. It is the one place to build undo/redo, an activity feed or an audit log without touching each command.

## When to use

- You want to record what the user did through commands: "Saved document", an audit trail, an analytics event.
- You need the result of a run to feed an undo stack.
- For one specific command, just `await cmd.run()` and use its result. For every raw event including starts, errors and
  cancellations, listen with `onManager("command:*", fn)`.

## Parameters

`fn(run)` receives a `CommandRun`:

- `id`: the command id (`"doc.save"`);
- `title`: its title at that moment (already translated if the title is a function);
- `args`: the arguments `run()` was called with;
- `result`: what the command's `run` returned (awaited);
- `at`: `Date.now()` when it finished.

## Returns

`off()`, which removes the hook. Inside a component or effect the hook is also removed with that owner.

## How it works

After a command's `run` resolves and was not aborted, every registered hook is called in registration order, then the
`command:done` event is emitted. Runs that were skipped (not permitted, `when` false, ignored while busy), cancelled or
that threw do not reach the hook. Hooks are plain functions called synchronously; they should be quick and should not
throw: a hook that throws makes that command's `run()` reject with the same error.

## Example

```ts
import { onCommandRun, command } from "march/managers";

const trail: string[] = [];

// Keep a human-readable activity trail of everything run through commands.
const off = onCommandRun((r) => {
  trail.push(`${new Date(r.at).toLocaleTimeString()} ${r.title}`);
});

command({ id: "doc.save", title: "Save", run: async () => "saved" });
// ... after commands.run("doc.save") finishes, trail has one more line

off();
```

## Common mistakes

- Expecting failed or cancelled runs: use `command:error` / `command:cancel` events for those.
- Doing async work inside `fn` and relying on it finishing before `run()` resolves: it does not wait.
- Registering the hook before a component exists and forgetting `off`: it stays for the life of the app.
