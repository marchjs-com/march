`ErrorPage` is a wrapper that shows a full-page error in place of your page content when the app raised one for the page.
Put it where the page normally renders; as long as there is no page error it just renders its children, and when the
error collector sets one it swaps them for a box with the message, the error code and a Close button (and a "Try again"
button when the error carries a retry action).

## When to use

- Around the main content / router outlet: `<ErrorPage><Outlet /></ErrorPage>`, so a fatal or session error replaces the
  page instead of leaving a broken screen. This is the display behind the rule `"page"`.
- Errors that belong next to a form or card: use `ErrorInline`. Short, passing errors: the default toast.
- A different look: replace the display with `errors.display("page", fn)` and render your own component from
  `errors.page()`.

## How it works

`ErrorPage` reads the `errors.page` signal. The rule `"page"` (also the built-in one for `fatal` errors) sets it with
the error; `errors.clear("page")` empties it. The component returns a function, so it re-renders when the signal changes:

- No error: the `children` (nothing if you pass none).
- Error: a `div.m-error.m-error-page` with `role="alert"` (screen readers announce it when it appears), the user-facing
  text from `errors.message(error)` as the title, a muted line with the error `code` and, when it exists, the HTTP
  `status` (`HTTP_503 · 503`), and a **Close** button that clears the page error and shows the children again.
- If `error.context.retry` is a function, a **Try again** button appears; it clears the error and calls the function.
  The collector does not add it for you: put it in when you capture, as in the example.

Texts ("Try again", "Close") go through March translations, so they follow the app's language.

## Props

- `children` — the page content, shown while there is no page error. Default: nothing.

## Example

```tsx
import { errors, ErrorPage } from "march/errors";
import { Outlet } from "march/router";
import { net } from "march/net";

errors.install();
errors.rule({ type: "server" }, "page");               // server failures take over the page

async function loadReport() {
  try { return await net.get("/api/report", { report: false }); }
  catch (e) {
    // the retry function makes the page show a "Try again" button
    errors.capture(e, { context: { retry: loadReport } });
  }
}

export function Shell() {
  return <main>
    <ErrorPage>
      <Outlet />
    </ErrorPage>
  </main>;
}
```

## Common mistakes

- Placing it somewhere that is not part of the layout (an extra panel): the error replaces only its children; wrap the
  page area.
- Expecting "Try again" without `context.retry`: only a function value there enables the button.
- Using it for field errors: those are `ErrorInline`'s job (rule `"inline"` with `context.target`).
