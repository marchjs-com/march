`debuggerPlugin(options?)` puts **a complete debugging experience into an `AppUI`**: a debug session, the `Debugger`
panel, breakpoint marks in the code editor's gutter, commands in the palette and the keys F5, Shift+F5, F8, F10, F11 and
Shift+F11. The host app only has to build and run the code.

## When to use

- You build an IDE or playground with `AppUI` and want breakpoints, stepping and a recorded timeline of the run.
- You want one switch to wire the pieces (session, panel, gutter, keys) instead of doing it by hand. For a custom layout,
  use `createDebugSession` and `Debugger` yourself.

It needs `typeScriptPlugin` in the same AppUI: instrumenting code (writing the debugger's calls into it) is done by the
TypeScript worker. Without it, `prepare()` throws an error saying so.

## How it works

The plugin has the id `march.debugger`. On activate it:

1. creates a **session** with `createDebugSession(options)` (so all `DebugSessionOptions` such as `evaluate`,
   `persist`, `maxSteps` work here) and provides the `"debugger"` service;
2. provides a `"gutter"` service: `codeEditorPlugin` reads it for script files, draws the breakpoint marks (off,
   log, conditional, normal), the lit paused line, and toggles a breakpoint when a line number is pressed;
3. registers commands (group "Debug") and binds their keys, also while typing in the editor: Start F5, Stop
   Shift+F5, Continue F8, Step over F10, Step into F11, Step out Shift+F11, plus Step back (no key). A command is
   available only when it makes sense (Continue and the steps while paused);
4. adds a **panel** (id `debug`) with the `Debugger` component, wired to the session;
5. if `reveal` is given, shows the stopping file at its line every time a new stop happens.

The **host runs the code**. The service's `active()` says a debug run is wanted. `start()` sets it and calls your `run`;
you then build your files, pass them through `prepare(files)` (it instruments script files and starts the session for
them) and run what comes back. `stop()` ends the session, clears `active()` and calls `run` again so you can build
without the debugger's calls. Only `.js .jsx .ts .tsx .mjs .mts` files are changed (declaration files are skipped).
Removing the plugin ends the session.

## Options

All of `DebugSessionOptions` (`evaluate`, `untrack`, `maxSteps`, `persist`, `global`), and:

- `run`: build and run the code; called by `start()` and `stop()`.
- `reveal(file, line)`: open a file at a line (a frame, breakpoint or output line pressed, and every new stop).
- `panel`: `{ id?, title?, icon? }` of the panel (id `"debug"`), or `false` for the service only.
- `view`: props for the panel's `Debugger` (sections, labels, icons, layout...).
- `keys` (default `true`): `false` leaves the keys unbound (the commands remain).

## Example

```tsx
import { AppUI, codeEditorPlugin, typeScriptPlugin, debuggerPlugin } from "march/ui";

function Ide(props: { files: Record<string, string>; execute: (files: Record<string, string>) => void }) {
  let svc: any; // the "debugger" service, picked up through the kit

  // Build and run: instrument only while a debug run is wanted.
  const run = async () => {
    const files = svc?.active() ? await svc.prepare(props.files) : props.files;
    props.execute(files);
  };

  return <AppUI panels={[]} kit={(kit) => { svc = kit.service("debugger"); }} plugins={[
    typeScriptPlugin({ worker: "/ts-worker.js", typescript: "/typescript.js", lib: "/lib/" }),
    debuggerPlugin({ run, reveal: (file, line) => console.log("show", file, line), persist: "ide.debug" }),
    codeEditorPlugin(),
  ]} />;
}
```

## Common mistakes

- Omitting `typeScriptPlugin`: `prepare` throws "the debugger needs the TypeScript plugin".
- Calling `execute(props.files)` without `prepare` while `active()`: the code reports nothing to the session, which
  waits for ever.
- Not rebuilding in `run` after Stop: the code would keep calling the (now silent) debug hooks; build without them.
- Trying to pass `session`, `onStart`, `onStop` or `onReveal` in `view`: the plugin wires those itself (`view` does not
  accept them); give `run` and `reveal` as plugin options instead.
