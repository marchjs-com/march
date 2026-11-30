`connectionFeature` is the built-in layout feature behind `features={{ connection: … }}`: while the browser is
offline, a small warning badge ("You are offline") appears in a page corner, and screen readers announce it. When the
connection comes back the badge disappears. It tells people why a save failed or a page did not load, before they
wonder. It is off by default.

## When to use

- Apps that talk to a server (forms, dashboards, chat) and can be used on unreliable networks, such as phones.
- An app that works fully offline and syncs later: you may still want it, with a softer `label` ("Working offline").

## How it works

The state comes from the browser: `navigator.onLine` at start, then the window's `online` and `offline` events. When
the feature starts it puts a live region (`role="status"`, `aria-live="polite"`, hidden while online) into the corner
right away, so that going offline is announced even before anything else has loaded. After the first paint the
`Badge` component is loaded in its own chunk; while offline the region shows a warning-toned `Badge` with a dot and
the label. The region sits at order -10, nearer the corner's edge than most controls. Stopping the feature removes the
listeners and the badge.

`navigator.onLine` only says whether the device has a network; it can be `true` while a server is unreachable. For
"server down" messages, show your own error state.

## Options

- `corner` — where the badge sits. Default `"top-end"`.
- `label` — the text. Default "You are offline", translated.

## Example

```tsx
import { Layout } from "march/ui";
import { Outlet } from "march/router";

export const App = () =>
  <Layout features={{ connection: { label: "No connection. Changes will be saved when you are back online." } }}>
    <Outlet />
  </Layout>;
```

## Common mistakes

- Relying on it to detect a failing API: it only reflects the browser's network state.
- Placing it in the same corner as a busy control (`bottom-end` with back-to-top and feedback): the corner gets
  crowded. Keep the default `top-end` or another free corner.
