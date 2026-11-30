`ErrorBox` shows an error in the place where content failed to appear: a panel whose request failed, a chart whose data
could not be parsed, a page section whose component threw. It turns the error into words (the `message` of an `Error`,
or the value itself as text), adds an optional bold title, and, when you give it a `retry` function, a "Retry" button
under the text. It is an `Alert` in the danger tone without an icon and without a dismiss button, so it looks like the
rest of the app's messages.

## When to use

- Content could not be loaded or drawn and the person can try again: **ErrorBox**.
- A form field is invalid: show the message on the field (**Field** / the input's `error`), not in a box.
- A warning or information that is not a failure: **Alert** with `tone="warn"` or `"info"`.
- A short-lived failure message after an action ("Could not save"): **toast** with the danger kind.
- An async component or a subtree that may throw: wrap it in `<Try fallback={(e, retry) => …}>` and return an ErrorBox
  from the fallback, so the error and the retry come from Try.

## How it works

`ErrorBox` runs once and returns the root element of an Alert:
`<div class="m-alert m-alert-danger m-error m-errorbox" role="alert">`.

- The text is computed live from `error`, then `message`: if the value is an object with a `message`, that message is
  shown; a plain object without one is shown as its JSON (`{"code":503}`); any other value is converted with
  `String(value)`; with nothing to show (an empty object included), "Something went wrong." translated to the
  app's locale. Both props may be signals or accessors, so one ErrorBox can follow the latest error of a query.
- The text is placed in a `<p class="m-errorbox-text">` as text, never as HTML, so an error message cannot inject
  markup.
- `title` is drawn in the Alert's title line, wrapped in `.m-errorbox-title`.
- `retry` adds a small secondary Button (`.m-errorbox-retry`) under the text; a click calls your function. ErrorBox
  does not wait for it or show a spinner: if the retry takes time, the surrounding code should show a Loader again.
- The whole box keeps the danger text colour; there is no dismiss button, because the error stays until the content
  loads.

## Props

- `error` — the error: an `Error`, any object with `message`, a string, or an accessor returning one of these.
- `message` — the text to use when `error` is empty (`null` / `undefined`). Replaces the default "Something went
  wrong.".
- `title` — a bold first line ("Could not load the invoices"); text, a node or an accessor.
- `retry` — a function; when given, the Retry button is shown and calls it.
- `retryLabel` — the content of the Retry button: text, a node or an accessor. Default "Retry" (translated).
- `class` — extra classes on the root.

## Example

```tsx
import { ErrorBox, Loader } from "march/ui";
import { query } from "march/data";

function Invoices(props: { api: { invoices(o: { signal: AbortSignal }): Promise<{ id: string; total: string }[]> } }) {
  const invoices = query(({ signal }) => props.api.invoices({ signal }));
  return <section>
    <If when={invoices.error()}>
      {/* the error's message is shown as text; Retry runs the query again */}
      <ErrorBox title="Could not load the invoices" error={invoices.error()} retry={() => invoices.refetch()} />
      <Else>
        <If when={invoices.loading()}>
          <Loader text="Loading invoices…" />
          <Else>
            <ul><For each={invoices() ?? []} key="id">{(i) => <li>{i().total}</li>}</For></ul>
          </Else>
        </If>
      </Else>
    </If>
  </section>;
}
```

```tsx
// a friendlier text than the raw error, and a button label that says what happens
<ErrorBox message="We could not reach the server." retry={reconnect} retryLabel="Reconnect" />
```

## Accessibility and keyboard

The root is `role="alert"`, so a screen reader reads the title and the message as soon as the box appears. The
message is plain text in a paragraph. The Retry button is a native button in the reading order after the text:
reachable with Tab, pressed with Enter or Space. Moving focus to it is up to you; do it only when the error replaced
the element the person was working in.

## Common mistakes

- Passing an object without `message` (a JSON error body): the box shows its JSON, which is rarely what people should
  read. Pass `error={body.detail}` or map it to an `Error` first.
- Showing the raw technical message to everyone ("TypeError: Failed to fetch"): give `message` a human sentence and log
  the error yourself.
- Expecting Retry to show progress: it only calls your function. Let the query's loading state bring back a Loader.
- Using ErrorBox for warnings: `role="alert"` interrupts the screen reader every time. Use an Alert with another tone.
