`feedbackFeature` is the built-in layout feature behind `features={{ feedback: … }}`: a small "Feedback" button in a
page corner. Pressing it opens a dialog with a multi-line text field; what the person writes is handed to your
`onSubmit` function, and a "Thanks for your feedback!" toast confirms it. Sending the text somewhere (your API, an
issue tracker, an e-mail service) is up to you. It is off by default.

## When to use

- Betas, internal tools and new features where you want short, in-context comments from users with no extra page.
- A structured form (rating, category, screenshot): build your own dialog; this one asks for one message only.

## How it works

When the feature starts it adds a wrapper to the corner (default `bottom-end`, order 10, so it comes after a
back-to-top button at order 0, which stays nearer the edge) and, after the first paint, loads `Button` in its own
chunk and renders a small button there. On click it loads the dialog module and opens `prompt` with your `title` and
`messageLabel` and a multi-line field:

- Cancel, Escape or an empty message: nothing happens.
- A message: `await onSubmit(text)`. If `onSubmit` returns a promise, the thank-you waits for it.
- Then, unless `thanks` is `false`, the toast module is loaded and a success toast shows the `thanks` text.

If `onSubmit` throws or its promise rejects, no thank-you is shown and the feature shows a danger toast ("Your feedback
could not be sent.") instead of an unhandled rejection. Catch errors inside `onSubmit` yourself when you want your own
message. The button is removed
when the layout goes away.

## Options

- `onSubmit` — `(text: string) => unknown`, may be async. Without it the message is dropped (only the thank-you shows).
- `corner` — default `"bottom-end"`.
- `label` — the button text. Default "Feedback".
- `title` — the dialog title. Default "Feedback".
- `messageLabel` — the label of the text field. Default "Your message".
- `thanks` — the toast text (default "Thanks for your feedback!"), or `false` for no toast.

All defaults are translated.

## Example

```tsx
import { Layout, toast } from "march/ui";
import { Outlet } from "march/router";

// The feature's own thank-you is off (thanks: false): this function reports success and failure itself.
async function sendFeedback(text: string) {
  try {
    const res = await fetch("/api/feedback", { method: "POST", body: JSON.stringify({ text, page: location.pathname }) });
    if (!res.ok) throw new Error(res.statusText);
    toast("Thanks! We read every message.", { kind: "success" });
  } catch {
    toast("Could not send. Please try again.", { kind: "danger" });
  }
}

export const BetaLayout = () =>
  <Layout features={{
    feedback: { onSubmit: sendFeedback, thanks: false, label: "Ideas?", messageLabel: "What should we improve?" },
  }}>
    <Outlet />
  </Layout>;
```

## Common mistakes

- Forgetting `onSubmit`: people get a thank-you, but their message goes nowhere.
- Putting it in the same corner as a chat bubble: both stack in that corner by order; move one with `corner`.
