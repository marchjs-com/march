`errors` is March's single place for everything that goes wrong at run time. Uncaught exceptions, unhandled promise
rejections, errors caught by component boundaries (`<Try>`, `<Outlet>`) and failed requests of `march/net` all flow into
it. It turns each one into an `AppError`, merges repeats, decides **how to show it** (toast, inline message, full page or
nothing) by rules you write, and can send it to your logging service. Without it, each screen would invent its own
error handling.

## When to use

- Once at start-up: `errors.install()` and a few `errors.rule(...)` lines say how the whole app reacts to failures.
- In your code, to report a problem you handled yourself: `errors.capture(e)`.
- To read or show state: the `errors.list`, `errors.page` and `errors.inline(target)` signals.
- For one request's error use `try / catch` or the promise; `errors` is for what should be visible or logged app-wide.

## How it works

`capture(e, init?)` is the heart. It normalizes `e` into an `AppError` (see `AppError.from`), ignores an error it has seen
already, and **de-duplicates**: the same type, code, status, message and source within the dedupe window (3 s, option
`dedupe`) only increments `count` on the first record and shows nothing again. For a new error it picks the **first
matching rule** (yours in the order added, then the built-in ones), stores a `Captured` record at the front of
`errors.list` (newest first, at most 50), shows it, emits events and calls the reporter.

Built-in rules, last in line: aborts and `info` errors are silent; warning-level WebSocket errors are silent; an error a
boundary already handled is silent; a `validation` error that has `context.target` is shown inline; `fatal` goes to the
page; everything else is a toast.

The ways to show an error:

- `"toast"`: a message through the UI toast (loaded on demand); warning, info or danger styling follows the severity.
- `"inline"`: written to the slot `errors.inline(error.context.target)`, which an `<ErrorInline target="…" />` shows.
  Without a `target` it falls back to a toast.
- `"page"`: set on `errors.page`, which `<ErrorPage>` renders.
- `"silent"`: collected and reported but not shown.
- A function `(error) => void` for anything else.

`errors.message(e)` gives the text for users: translated, friendly sentences per error type ("You are offline.", "Please
sign in again."). A server's own message is used only for `validation`, `conflict` and plain `http` errors (never the
bare "HTTP 500"). A bare HTTP 400 (no field errors in the body) is a plain `http` error; a 400 is `validation` only when
its body names fields (`errors` / `fields`), and 422 is always `validation`.

## Members

- `install({ window, boundaries, dev, dedupe })` — start collecting. `window` (default on): `error` and
  `unhandledrejection` listeners (added once; a cancelled request's rejection is swallowed). `boundaries` (default on):
  errors caught by `<Try>` / `<Outlet>`. It also connects `march/net` and sockets through `setErrorSink`. `dev: true`
  shows the developer layer. `dedupe` is the window in ms. Safe to call again.
- `rule(match, show)` — `match` is an object compared with `===` to the error's `type`, `code`, `status`, `severity`,
  `source`, or a function `(error) => boolean`. Returns a function that removes the rule.
- `display(name, fn)` — replace how `"toast"`, `"inline"` or `"page"` work (for example your own toast).
- `capture(e, init?)` — report any thrown value yourself; returns the `AppError`.
- `report(fn)` — called once per de-duplicated error with a JSON-safe copy (no response bodies or DOM) and the record;
  aborts are skipped; a throw in `fn` is ignored. `report(null)` removes it. Nothing is reported by default.
- `on(name, fn)` — events `error:captured`, `error:shown`, `error:reported`, `error:cleared` (an error was cleared by
  `clear()`); returns an unsubscribe function.
- `list`, `page`, `inline(target)` — the signals described above.
- `clear(what?)` — `"page"`, `{ target }` or nothing for everything (page, inline slots, list, dedupe memory). It emits
  `error:cleared` for each error it removes.
- `dev(on)` — show or hide the developer layer.
- `message(e)` — the user-facing text.

## Example

```tsx
import { errors, ErrorPage, ErrorInline } from "march/errors";
import { net } from "march/net";
import { Outlet } from "march/router";

// start-up
errors.install({ dev: import.meta.env?.DEV });
errors.rule({ type: "auth" }, "page");                                  // session ended: full page
errors.rule({ status: 429 }, (e) => console.info("slow down", e.message)); // custom handling
errors.report((e) => navigator.sendBeacon("/log", JSON.stringify(e)));  // send to your logger

// a form: validation errors land next to the form
async function save(data: object) {
  try { await net.post("/api/profile", data, { report: false }); }   // we report it ourselves
  catch (e) { errors.capture(e, { context: { target: "profile" } }); }
}

function App() {
  return <ErrorPage><Outlet /></ErrorPage>;
}
function ProfileForm() {
  return <form on:submit={(ev) => { ev.preventDefault(); void save({}); }}>
    <ErrorInline target="profile" />
    <button type="submit">Save</button>
  </form>;
}
```

## Common mistakes

- Calling `install()` after the first requests: errors before it are not collected; call it first.
- Expecting every error to show: repeats within 3 seconds are counted, not shown again, and aborts are silent.
- Putting a rule after relying on it for an earlier error: rules apply when an error is captured, not retroactively.
- Matching with a nested object: `match` compares the five listed fields only; use a function for anything else.
- Using `error.context.target` without a rule: only validation errors with a target go inline by default; add a rule
  for other types.
- Capturing an error `march/net` already reported, with a target: the error is not counted or reported twice, and the
  target you give now shows it inline; but the first report had no target and already became a toast. Pass
  `report: false` to the request and capture the error yourself to get only the inline message.
