`Alert` puts a message on the page that stays there until the page changes or the person closes it: "Your trial ends in
3 days", "The import finished with 2 warnings", "This project is read-only". It shows the message in one of five tones
(`info`, `success`, `warn`, `danger`, `neutral`), each with its own tinted background, border and icon, and can carry an
optional bold title, a next step (a button or an `action()`) and a × button that dismisses it. `Notice` is the same
function under another name.

## When to use

- A message that belongs to a place on the page and should stay visible while the person reads or works: **Alert**.
- A short confirmation that appears for a few seconds and goes away by itself ("Saved", "Link copied"): use **toast**
  (it draws a raised Alert in a floating stack for you).
- An error in place of content that failed to load, with a "Retry" button: **ErrorBox** (an Alert in the danger tone,
  already wired for an `Error` object and a retry function).
- A screen or list with nothing in it yet: **Empty**.
- A decision the person must take before going on ("Delete 12 files?"): a confirm **Dialog**, not an Alert.
- A small state marker next to a word (a "Beta" label, a count): **Badge** or **StatusDot**.

## How it works

`Alert` runs once. It keeps one internal signal, "shown"; while it is true the alert's `<div class="m-alert">` is on
the page, and when the × button sets it to false the whole element is removed and `onDismiss` is called. A dismissed
Alert never comes back by itself: if it should reappear (a new version, a new error), render it again, for example
under an `<If>`.

- `tone` accepts a value, an accessor or a signal (in JSX, `tone={$failed ? "danger" : "info"}` is already live, because
  props are getters). When it changes, the tone class (`m-alert-<tone>`), the colours, the
  ARIA role and the default icon all follow.
- The role comes from the tone: `danger` and `warn` get `role="alert"` (screen readers announce it at once), the others
  `role="status"` (announced politely). `role` overrides that choice.
- `title` and `class` may be accessors too. `title` is drawn as a `<strong class="m-alert-title">` above the body.
- The body is `body` if you give it, otherwise the children.
- `action` is drawn in `.m-alert-action`. Plain nodes are placed as they are; `action()` objects become small
  ActionButtons, so their permission check, confirmation and pending state come with them. The list may be a signal.
- `actionPlacement`, `dismissable` and a custom `icon` are read once, when the alert is created.

## Props

- `tone` — `"info"` (default), `"success"`, `"warn"`, `"danger"` or `"neutral"` (a grey surface). Value or accessor.
- `title` — a bold first line; text, a node or an accessor. Leave it out for a one-line message.
- `body` / `children` — the message itself. `body` wins when both are given.
- `icon` — left unset, the tone's icon is drawn (info circle, check circle, triangle, alert circle; `neutral` uses the
  info circle) and follows a live tone. An icon object from `march/icons` or any node replaces it; `null` hides it.
- `action` — the next step: one node, a list of nodes, or `action()` objects (drawn as small buttons).
- `actionPlacement` — `"end"` (default): the actions sit to the right of the text, before the × button, and wrap under
  it when there is no room. `"below"`: under the text, inside the main column.
- `dismissable` — `true` adds the × button (an IconButton). Default `false`.
- `dismissLabel` — the accessible name of the × button. Default "Dismiss", translated with the app's locale.
- `dismissIcon` — what the × button shows instead of the × glyph (an icon object or a node).
- `onDismiss` — called after the alert has been removed.
- `variant` — `"soft"` (default): the tone's tinted fill. `"raised"`: the surface of a floating layer with a shadow,
  where the tone colours only the icon; toasts use it.
- `role` — an ARIA role instead of the one the tone picks (for example `"status"` for a warning that should not
  interrupt).
- `partClass` — `{ icon, body, dismiss }`: extra classes on those parts, for a host component that styles them.
- `class` — extra classes on the root.
- `m:color` (common prop) — paints the alert with a theme colour token (`"brand-purple"`) instead of the tone colours.

## Events

`onDismiss()` is the only event: it fires once, after the × button removed the alert. Clicks on action buttons are
handled by those buttons (`onClick` on your node, or the `action()`'s own run).

## Example

```tsx
import { Alert, Button, action } from "march/ui";
import { sparkles } from "march/icons";

function BillingNotices(props: { daysLeft: number; retryPayment: () => Promise<void> }) {
  let $paymentFailed = true;
  // an action() object: it renders as a small button and shows its own pending state
  const retry = action("Retry payment", async () => {
    await props.retryPayment();
    $paymentFailed = false;
  });
  return <div class="notices">
    {/* props are live getters: tone, title and action follow the signal
        (danger with role="alert" while it fails, success afterwards) */}
    <Alert tone={$paymentFailed ? "danger" : "success"} title={$paymentFailed ? "Payment failed" : "Paid"}
      action={$paymentFailed ? [retry] : []}>
      Your card was declined on 28 November.
    </Alert>
    {/* a dismissable reminder; the × button is labelled for screen readers */}
    <Alert tone="warn" dismissable dismissLabel="Hide trial reminder" onDismiss={() => console.log("hidden")}>
      Your trial ends in {props.daysLeft} days.
    </Alert>
    {/* a brand-coloured announcement with its own icon and the action under the text */}
    <Alert m:color="brand-purple" icon={sparkles} title="New" actionPlacement="below"
      action={<Button size="sm" href="/changelog">What changed</Button>}>
      Dark theme is here.
    </Alert>
  </div>;
}
```

## Accessibility and keyboard

`danger` and `warn` alerts are `role="alert"`: a screen reader reads them as soon as they appear, so keep them for
things that need attention. The other tones are `role="status"` and are read when the reader is free. Note that an
alert present at first page load is usually not announced; an alert that appears later is. The icon is decorative
(`aria-hidden`); the meaning is in the text, never in the colour alone. Actions are ordinary buttons after the text in
the Tab order, followed by the × button, which is named by `dismissLabel`. Tone colours keep text contrast in every
theme.

## Common mistakes

- Expecting a dismissed alert to come back when a prop changes: dismissing removes it for good. Wrap it in `<If>` (or a
  keyed `<For>`) and render a new one.
- Using `danger` for every message: each one interrupts the screen reader. Use `info` or `neutral` for information.
- Passing `actionPlacement` or `dismissable` as a signal: they are read once. Render a different Alert instead.
- Writing your own coloured `<div>` for one colour: use `m:color="brand-orange"` on the Alert.
- Building a temporary "Saved" message with an Alert and a timer: call `toast` instead; it handles timing, stacking
  and announcements.
