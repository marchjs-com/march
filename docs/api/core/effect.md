`effect` runs a function **now**, remembers which signals it read, and runs it again whenever one of them changes. It is
how you do something in the outside world in response to state: write to `localStorage`, set `document.title`, start a
timer, draw on a canvas, call an API. Anything that is not "put this value into the page" (the page itself is updated
for you by JSX bindings).

## When to use

- A **side effect** that must follow state: `effect(() => { document.title = $title; })`.
- Talking to something that is not March: a chart library, a WebSocket, a `ResizeObserver`.
- Do **not** use it to compute a value from other signals: that is a computed (`const $double = $n * 2` in March JSX, or
  `computed(() => n() * 2)`), which is cached and can be read from JSX. Writing a signal inside an effect to mirror
  another one is a smell; derive it instead.
- Do **not** use it to show a value: `{$name}` in JSX already updates exactly that text node.

## How it works: the mental model

March has three pieces. **Signals** hold values that change. **Computeds** derive values from signals. **Effects** react.
When an effect runs, March watches every signal it reads (`$count`, `count()`, a `computed`, a prop getter). Those become
its **dependencies**. When any dependency changes, the effect is scheduled to run again, and it re-collects its
dependencies from scratch each run, so a signal it reads only inside an `if` branch is tracked only while that branch runs.

- **Timing.** The first run is synchronous, when you call `effect`. After that, a write like `$count = 5` re-runs the
  affected effects right away (before the next line of code), unless you are inside `batch(() => { … })`, which groups
  several writes so each effect runs once at the end.
- **Equality.** It re-runs only when a signal's value actually changed (`Object.is` by default).
- **Not tracked.** Signals read inside `untrack(() => …)` or with `.peek()` do not become dependencies.
- **Return value is ignored.** `fn` returns nothing; to clean up, use `onCleanup` inside it.

### Ownership and cleanup

An effect created while a component (or another effect) is running is **owned** by it. When that owner is disposed (the
component leaves the page, the `<If>` branch closes, the `<For>` row is removed) the effect stops by itself, and its
`onCleanup` callbacks run. Effects and components created inside an effect belong to it too: they are disposed before each re-run. You get the same stop on demand from the function `effect` returns (the **disposer**). An
effect created with no owner (at module top level, in a plain timer) lives until you call the disposer.

Before every re-run, and when it is disposed, the callbacks registered with `onCleanup` inside the effect run. That is
where you undo what the previous run set up.

## Parameters

- `fn` — `() => void`. Read signals inside it to subscribe. Its return value is ignored.

## Returns

`() => void`, the disposer: stops the effect and runs its cleanups. Calling it again is harmless.

## Example

```tsx
import { effect, onCleanup } from "march";

function Clock(props: { interval: number }) {
  let $now = new Date();

  // runs now, and again whenever props.interval changes
  effect(() => {
    const id = setInterval(() => { $now = new Date(); }, props.interval);
    // before the next run (new interval) and when the component leaves, stop the old timer
    onCleanup(() => clearInterval(id));
  });

  // persist a setting: reads $now, so it re-runs each tick
  effect(() => { localStorage.setItem("last-seen", $now.toISOString()); });

  return <time>{$now.toLocaleTimeString()}</time>;
}
```

## Common mistakes

- Reading a signal after an `await` or inside a callback (`setTimeout`, `.then`): only reads that happen **synchronously
  while `fn` runs** are tracked. Read the signal first (`const n = $count`), then use it later.
- Writing the signal you read, in the same effect: it can loop forever. Use `untrack`, or restructure.
- Forgetting cleanup: a timer or listener started in an effect without `onCleanup` is started again at every run.
- Destructuring props at the top of a component (`const { n } = props`): the effect then reads a constant. Read
  `props.n` inside the effect.
- Using an effect to keep two signals in sync: derive one from the other instead.
