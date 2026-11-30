`configureNotifications` decides how the notification manager shows a message: as a system notification outside the
page, as an in-app toast, and how many past messages it keeps. The manager (`notifications()`) gives you one
`notify()` call. Depending on the situation the message becomes a browser notification (when the tab is hidden and the
person allowed it) or a toast in the app, and it is always saved in a small inbox with an unread count.

## When to use

- You want system notifications even while the tab is visible (`native: "always"`), or never (`native: "never"`).
- You have your own snackbar or toast component: pass it as `toast`.
- You need a longer or shorter history (`keep`).
- A single message can override the route with `notify({ via: "native" | "toast" })`; no reconfigure needed.

## How it works

`configureNotifications(config)` merges the options and disposes the live manager (open system notifications are
closed, the inbox is lost); the next `notifications()` call starts a new one. For each `notify()`:

1. If a system notification is allowed (permission granted, and `native` is `"always"`, or `"hidden"` with the tab
   hidden), it is shown and the record's `via` is `"native"`.
2. Otherwise, if `toast` is set, it is called and `via` is `"toast"`.
3. If neither runs, `via` is `"none"`. The record still enters the inbox.

The browser permission itself is asked from a click with `notifications().request()`.

## Parameters

- `config.native` — `"hidden"` (default): system notification only while the tab is not visible. `"always"`: whenever
  permission is granted. `"never"`: toasts only.
- `config.toast` — `(n) => void` or `null`. Default: March's toast, with an action button when `onClick` is given.
  `null` means system notifications only; messages that cannot go native are dropped from the screen.
- `config.keep` — messages kept in the inbox, newest first. Default `50`.

## Returns

Nothing (`void`).

## Example

```ts
import { configureNotifications, notifications } from "march/managers";

configureNotifications({
  native: "always",
  keep: 100,
  toast: (n) => mySnackbar.show(n.title, n.body),
});

// From a click: ask once, then notify
await notifications().request();
notifications().notify({ title: "Upload finished", body: "report.pdf", onClick: () => openFile("report.pdf") });
```

## Common mistakes

- Calling `request()` on page load: browsers ignore prompts without a user action.
- Setting `toast: null` and expecting visible messages while the tab is open.
