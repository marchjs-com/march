`ToastHost` renders the stack where the messages of `toast()` appear. You do not need it to show toasts: the first
`toast()` call mounts one automatically at the bottom end of the page when the app has none. Place your own when you
want to choose the corner (top centre for a mobile layout, bottom start next to a chat panel), add classes, or put the
stack inside a particular part of the app.

## When to use

- The default bottom-end corner is fine: nothing to do, call `toast()`.
- Another position or your own classes: render **`<ToastHost position="…" />`** once, near the root of the app.
- A shell that hosts pages which may bring their own host (a docs site, an IDE preview): give the shell a
  `<ToastHost fallback />`, which shows the toasts only while no other host is visible.

## How it works

ToastHost renders a `<div class="m-toasts">` with a keyed `<For>` over the shared toast list. The stack is fixed to the
viewport, lets clicks pass through between toasts, and spans the width on screens up to 640px. It is the polite live
region that announces new toasts. While the pointer is over it or focus is inside it, every toast's timer pauses.

Hosts coordinate through the shared list: every non-fallback host that is in the document and visible (checked with
`checkVisibility`) draws the toasts; fallback hosts, including the automatic one, draw nothing while such a host
exists. So placing your own host after toasts already appeared is fine: the automatic stack empties and yours takes
over. When a host is removed (its owner is disposed) it unregisters and the timers resume.

## Props

- `position` — `"bottom-end"` (default), `"bottom-start"`, `"bottom-center"`, `"top-end"`, `"top-start"`,
  `"top-center"`. Start / end follow the writing direction (end is the right edge in English, the left in Arabic).
- `class` — extra classes on the stack (string, array or object); may be reactive.
- `fallback` — `true`: draw toasts only while no other ToastHost is visible.

## Example

```tsx
import { render } from "march";
import { ToastHost, toast, Button } from "march/ui";

function App() {
  return <main>
    <Button on:click={() => toast("Draft saved", { kind: "success" })}>Save draft</Button>
    {/* one stack for the whole app, at the top centre */}
    <ToastHost position="top-center" />
  </main>;
}

render(() => <App />, document.getElementById("app"));
```

## Accessibility and keyboard

The stack has `aria-live="polite"` and `aria-relevant="additions"`: a toast is announced once when it appears. Danger
toasts carry `role="alert"` themselves. Buttons inside are reachable with Tab, and the toasts wait while focus is there.

## Common mistakes

- Rendering a ToastHost in every page component: each visible one draws every toast, so the person sees duplicates.
  Place one near the root.
- Putting the host inside a part of the page that can be hidden (a closed tab, a collapsed panel): toasts are still
  added but nobody sees them. Keep it in a part that is always shown.
