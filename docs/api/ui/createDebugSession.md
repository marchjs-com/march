`createDebugSession(options?)` makes the **engine behind a debugger**: a recording of a program run, plus the controls
(continue, step, step back), breakpoints, watches and console output that work on that recording. The `Debugger` panel
is only a view over a session; you can also drive a session from your own code or build another view.

## When to use

- You show a `Debugger` panel: create one session, pass it to the panel **and** to the code editor's gutter (so a
  click on a line number toggles a breakpoint).
- You build your own debug UI, or a test that checks what a program did step by step.
- You use the March IDE shell: `debuggerPlugin()` makes the session for you and exposes it as `service("debugger").session`.

## How it works

A web page cannot freeze itself and stay usable, so March does **not** halt your code. Instead the code is
*instrumented* first (the TypeScript plugin's `instrument` writes a one-line call before every statement; line numbers
stay the same). While the code runs at normal speed, each call reports to the session, which keeps a **step**: the
file and line, a copy of the names in scope with their values at that moment, and the call stack. "Pausing" means
the session *shows* a step of the recording and stops moving forward:

- `begin(metas)` starts a run (the old recording goes) and installs the hooks on `globalThis.__marchDebug` (the name
  can be changed with `global`). It also taps `console.log/info/warn/error/debug` so output is kept with its step.
- A run stops at: an enabled breakpoint whose `condition` is true, a `debugger;` statement, an error (when
  `pauseOnExceptions()` is true) or the very first step (`stopOnEntry()`). A breakpoint with a `log` message does not
  stop; it writes the message to the output (`{expr}` parts are evaluated at that step).
- `resume`, `stepOver`, `stepInto` and `stepOut` go forward to the next matching step. If the recording has no such
  step yet, the state becomes `"running"` and the session waits for the code to get there, for example after a click in
  the preview. `stepBack()` and `goTo(n)` move backwards in time within the recording.
- Values are copied when kept: plain data is cloned (arrays up to 200 items, objects up to 100 keys, 3 levels deep),
  a signal or computed becomes an accessor of the value it had then, and functions, elements and class instances stay
  live references.
- Only the newest `maxSteps` steps are kept; older ones are dropped.

Every field of the session that can change is a signal or a getter, so panels update by reading it inside JSX.

## Options

- `evaluate(expr, scope)`: how expressions (watches, conditions, logpoints) are run, with the step's names in `scope`.
  The default builds a small module from a `blob:` URL (no `eval`; the page's CSP needs `script-src blob:`).
- `untrack`: the `untrack` of the March copy that runs the code, when it differs from the one the panel uses, so that
  reading values never subscribes anything. Default: this copy's own.
- `maxSteps` (default `20000`): how many steps to keep.
- `persist`: a localStorage key. Breakpoints, watches and the three switches are saved under it and restored.
  Without it they live for this visit.
- `global` (default `"__marchDebug"`): the global the instrumented code calls. It must match what `instrument` writes.

## Returns

A `DebugSession` object. Main members:

- State: `state()` (`"idle" | "running" | "paused"`), `reason()` (`"breakpoint" | "debugger" | "exception" | "step" |
  "entry" | "time"` or `null`), `index()`, `range()`, `current()`, `shown()`, `frame` (a signal: the chosen stack
  frame, `0` is the step itself), `output()`.
- Controls: `begin`, `end`, `resume`, `stepOver`, `stepInto`, `stepOut`, `stepBack`, `goTo`.
- Breakpoints: `breakpoints()`, `toggleBreakpoint(file, line)`, `setBreakpoint(file, line, patch?)`,
  `updateBreakpoint`, `removeBreakpoint`, `clearBreakpoints`. Watches: `watches()`, `addWatch`, `updateWatch`,
  `removeWatch`, `watchValue(id)`.
- Switches (signals): `pauseOnExceptions`, `stopOnEntry`, `breakpointsActive`.
- Helpers: `scope()` (names visible at the step shown), `evaluate(expr)`, `litLine(file)` (the line to highlight in an
  editor).

## Example

```tsx
import { Debugger, CodeEditor, createDebugSession } from "march/ui";

// One session for the panel and the editor. `persist` keeps breakpoints between visits.
const session = createDebugSession({ persist: "my-ide.debug", maxSteps: 5000 });
session.stopOnEntry.set(false);

function Lab(props: { instrument: (code: string) => Promise<{ metas: any[]; run: () => void }> }) {
  let $code = "let total = 0;\nfor (let i = 0; i < 3; i++) total += i;\nconsole.log(total);";
  const start = async () => {
    const r = await props.instrument($code);
    session.begin(r.metas); // starts the recording, then...
    r.run();                // ...run the instrumented code
  };
  return <div class="lab">
    <CodeEditor lineNumbers bind:value={$code}
      lineMarks={() => session.breakpoints().map((b) => ({ line: b.line, kind: "breakpoint" }))}
      activeLine={() => session.litLine("main.ts")}
      onGutter={(line) => session.toggleBreakpoint("main.ts", line)} />
    <Debugger session={session} onStart={start} />
  </div>;
}
```

## Common mistakes

- Calling `begin` with metas of code that was **not** instrumented: nothing reports to the session, so it stays
  `"running"` forever.
- Expecting your code to freeze at a breakpoint. It runs on; you inspect the recording. Side effects (network calls,
  DOM changes) already happened when you look at an earlier step.
- Forgetting `end()` (or `Debugger`'s Stop) before building again: the console stays wrapped until `end()`.
- Mutating a kept value and expecting the live program to change. Kept plain data is a copy; only a signal's `set`
  writes through.
