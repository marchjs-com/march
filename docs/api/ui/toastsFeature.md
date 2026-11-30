`toastsFeature` is the built-in layout feature behind `features={{ toasts: true }}`: it gives the layout its own toast
host, the place where `toast("Saved")` messages appear. Toasts work without it, because the first `toast()` call
creates a host on its own; the feature exists so that the host is part of the layout, starts with it and is removed
with it. It is off by default and has no options.

## When to use

- You want the toast host to exist from the start (so the first toast does not wait for the host to be created) and
  to be cleaned up with the layout, for example in a layout that is mounted and unmounted (an embedded app, tests).
- Otherwise you do not need it: just call `toast()`.

## How it works

When the feature starts it adds a host at the end of `<body>` and, after the first paint, loads the toast module and
the portal in their own chunks. It renders a `ToastHost` inside a `Portal` on the `toast` layer, the layer above
dialogs and popovers, so messages stay visible over everything. Every `toast()` call from anywhere in the app then
shows its message in this host. When the layout goes away the host is removed with any toasts still on screen.

## Example

```tsx
import { Layout, Button, toast } from "march/ui";
import { Outlet } from "march/router";

export const App = () =>
  <Layout features={{ toasts: true }}>
    <Outlet />
  </Layout>;

// Anywhere below: the message shows in the layout's host.
export const SaveButton = (props: { save: () => Promise<void> }) =>
  <Button variant="primary" on:click={async () => {
    await props.save();
    toast("Changes saved", { kind: "success" });
  }}>Save</Button>;
```

## Common mistakes

- Rendering `<ToastHost />` yourself and turning the feature on: two hosts, messages can show twice. Pick one.
- Expecting toasts to stop working when the feature is off: they still work through the host the first `toast()`
  creates.
