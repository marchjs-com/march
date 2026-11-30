`beforeLeave(check)` lets a page ask "are you sure?" before the person leaves it. Register a function that returns
`false` (or a promise of `false`) to keep them on the page: typical for a form with unsaved changes.

## When to use

- A page with unsaved work (an editor, a long form): **beforeLeave**.
- Blocking a route for everyone who lacks a permission: a `guard` on the route or router instead; a guard decides
  whether a page may be *entered*, `beforeLeave` whether this page may be *left*.

## How it works

The check is added to a list the router consults when the person leaves the current page by:

- `navigate()` or a `<Link>` click to a different path (a query-only change of the same path is not asked about, and
  `navigate(…, { force: true })` skips the checks);
- the browser's Back and Forward buttons (the address is put back if you say no);
- closing or reloading the tab: here the browser shows its own generic prompt, and the check must answer
  **synchronously** with a literal `false`, because the browser does not wait for a promise.

Checks run one after another; the first `false` stops the navigation. They may be async, so you can show your own
`confirm()` dialog from the Dialog component and return its answer. Registered inside a component or an effect, the
check is removed automatically when that owner is disposed (the page is gone); it also returns an `off()` function to
remove it earlier. Outside any owner you must call `off()` yourself.

## Example

```tsx
import { beforeLeave } from "march/router";
import { confirm } from "march/ui";

function Editor() {
  let $text = "";
  let $saved = "";
  const dirty = () => $text !== $saved;
  // asks only while there are unsaved changes; the dialog's answer decides
  beforeLeave(() => !dirty() || confirm({ title: "Discard changes?" }));
  return <textarea value={$text} on:input={(e: Event) => { $text = (e.target as HTMLTextAreaElement).value; }} />;
}
```

## Common mistakes

- Returning `undefined`/`true` to mean "stay": only `false` stays.
- Expecting an async check to block closing the tab: only a synchronous `false` does.
- Registering it in a function that runs again and again: each call adds one more check (it is removed only with the
  owner).
