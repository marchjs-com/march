`Debugger` is the **panel of a debugger**: the controls (Start, Continue, Step over / into / out, Step back, Stop), a line
saying *where* and *why* the program stopped, a timeline of the recording, and the sections Watch, Scope, Call stack,
Breakpoints and Output. It shows and drives a `DebugSession` (made with `createDebugSession`); it does not run your
code by itself.

## When to use

- You build an in-page playground, IDE or tutorial where a person runs code and wants to inspect it: pair `Debugger`
  with a `CodeEditor` (breakpoints are set in the editor's gutter, not in the panel).
- You use the March IDE shell: `debuggerPlugin()` already puts this panel, the gutter and the F5 / F8 / F10 / F11 keys
  together. Use the component directly only for a custom layout.
- For plain logging or a console without stepping, use **Terminal** instead.

## How it works

A page cannot freeze itself, so the code is not paused. It is *instrumented* (a call is written before every statement),
runs at normal speed and reports every step to the session, which keeps a recording. The panel shows one step of that
recording: where it is, the names in scope with their values **at that step**, the call stack and the console output
written up to then. Controls move through the recording; when it has no further stop, the session waits and stops at
the next one the code reaches (for instance after a click in the preview).

- The panel creates its own empty session if you give none, but you almost always pass one so the editor and the panel
  share it.
- The status line shows a dot, why it stopped (breakpoint, `debugger;` statement, exception, entry, or plain pause) and a
  button `function · file:line` that calls `onReveal`.
- The timeline (a slider) appears when the recording has more than one step; dragging it goes back and forth in time.
- Sections are Disclosure blocks with a count badge (Watch, Breakpoints, Output). Opening or closing is remembered for
  the life of the panel. The default layout puts Watch beside Scope and Breakpoints beside Call stack, each pair in a
  Splitter whose divider you can drag; Output has its own row.
- Values are drawn with JsonView: a signal reads `signal → 3`, a function `ƒ name()`, an element `<div#id>`, and a name
  whose declaration has not run `‹not yet defined›`.
- Choosing a frame in Call stack makes Scope and the lit editor line follow that frame.
- The footer has three switches: Pause on exceptions, Stop on entry, Breakpoints on.

## Props

- `session`: the `DebugSession` to show and drive. Default: an empty session of its own.
- `onStart`: starts a run (when idle) or restarts it (when a run is on). The host builds the instrumented code and calls
  `session.begin(metas)`. Without `onStart` there is no Start / Restart button.
- `onStop`: ends the run. Default: `session.end()`. Give your own to rebuild the code without the debugger's calls.
- `onReveal(file, line)`: a frame, a breakpoint or an output line was pressed; show that file at that line in your editor.
- `sections`: which sections, in this order. Values: `"watch" | "scope" | "stack" | "breakpoints" | "output"`. Default: all
  five. Accepts a signal.
- `layout`: rows of sections; a row is one section name or a pair `[a, b]` shown side by side. Default
  `[["watch","scope"],["breakpoints","stack"],"output"]`. A section in `sections` that the layout does not name gets its
  own row; a name not in `sections` is skipped.
- `open`: sections open at first. Default: all.
- `outputLines` (default `4`): how many Output lines are visible; the box scrolls and keeps the newest line in view.
- `timeline` (default `true`): show the timeline slider. Accepts a signal.
- `options` (default `true`): show the footer switches. Accepts a signal.
- `depth` (default `0`): how deep a value opens at first (0: closed).
- `icons`: your own icon per button: `start`, `restart`, `resume`, `over`, `into`, `out`, `back`, `stop`. `false` hides
  the icon (the tooltip stays).
- `labels`: your own text for each label (`title`, `start`, `watch`, `noBreakpoints`, ...). Defaults are English and
  translated through March's i18n.
- `class`: extra classes on the root (`m-dbg`).

Buttons show their key in the tooltip: Start F5, Restart Ctrl+Shift+F5, Continue F8, Step over F10, Step into F11, Step
out Shift+F11, Stop Shift+F5. The panel itself does not bind those keys; `debuggerPlugin` does.

## Events

`onStart`, `onStop` and `onReveal` above are the panel's only callbacks. Everything else (breakpoints, watches,
stepping) happens on the session, which you can subscribe to by reading its signals.

## Example

```tsx
import { Debugger, CodeEditor, createDebugSession } from "march/ui";

const session = createDebugSession({ persist: "my-ide.debug" });

function DebugLab(props: { build: (code: string) => Promise<{ metas: any[]; run: () => void }> }) {
  let $code = "function add(a, b) {\n  return a + b;\n}\nconsole.log(add(2, 3));";
  let $revealed = 0;
  const start = async () => {
    const out = await props.build($code);
    session.begin(out.metas);
    out.run();
  };
  return <div class="lab">
    <CodeEditor lineNumbers bind:value={$code}
      lineMarks={() => session.breakpoints().map((b) => ({ line: b.line, kind: b.condition ? "conditional" : "breakpoint" }))}
      activeLine={() => session.litLine("main.ts")}
      onGutter={(line) => session.toggleBreakpoint("main.ts", line)} />
    <Debugger session={session} onStart={start} onReveal={(_file, line) => { $revealed = line; }}
      layout={["watch", "scope", ["breakpoints", "stack"], "output"]} outputLines={6} />
    <p>Last revealed line: {$revealed}</p>
  </div>;
}
```

## Accessibility and keyboard

The root is a `section` named by `labels.title`. Controls are icon buttons with accessible labels that include the
shortcut; unavailable ones are disabled (Continue and the step buttons work only while paused, Stop only while a run is on). The status line is a polite live
region, so a screen reader hears "Paused on breakpoint". The timeline is a labelled slider with "step n / total" as its
value text. Rows of Watch and Breakpoints have labelled inputs and a Remove button.

## Common mistakes

- Expecting a click on a line number in the panel to set a breakpoint: breakpoints are set in the editor's gutter (the
  `CodeEditor` props `lineNumbers`, `lineMarks`, `onGutter`) and listed in the panel.
- Not giving `onStart`: the panel then has no Start button and nothing begins a run.
- Passing two different sessions to the panel and the gutter: marks and the lit line will not match.
- A watch that says `‹not yet defined›` is not broken: that name's declaration has not run at this step.
- Expecting the page to be frozen while "paused". The code keeps running; you look at the recording.
