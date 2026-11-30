`notifications()` returns the notification manager's instance: one `notify()` call that shows a message to the user the
right way, plus a small inbox of everything that was shown. While your tab is in front, the message appears as an in-app
toast. While the tab is hidden and the user has allowed browser notifications, it appears as a system notification
instead, so a finished upload still reaches someone who switched to another window.

## When to use

- Telling the user that something finished or happened in the background: "Export ready", "New message".
- A bell icon with an unread count and a history list (`inbox()`, `unread()`).
- A transient message tied to a user action ("Saved"): `toast(...)` from `march/ui` is simpler.
- A blocking question: use a dialog.

## How it works

The instance is created on the first call and lives for the whole app; nothing asks the browser for permission until you
call `request()`.

`notify(opts)` chooses a channel:

1. system notification, if the browser supports it, permission is `"granted"`, and either `via: "native"` was set, or
   the config says so (`native: "hidden"`, the default, means only while the page is hidden; `"always"`; `"never"`);
2. otherwise the toast bridge (`config.toast`, by default March's `toast`), unless `via: "native"` forced a system
   notification that could not be shown;
3. otherwise nothing is shown.

Every call is stored in the inbox with the way it went out (`via`: `"native"`, `"toast"` or `"none"`), whatever happened.
The inbox keeps the newest `keep` (default 50) records.

## Members

- `notify(opts)` returns the `NotificationRecord`. Options: `title` (required), `body`, `tag` (same tag replaces the
  earlier system notification), `icon`, `kind` (toast tone, default `"info"`), `onClick` (runs when the system
  notification is clicked, or from the toast's action button), `actionLabel` (default "Open"), `via`
  (`"auto" | "native" | "toast"`), `silent`.
- `permission()`: the browser permission, reactive.
- `request()`: asks for permission and resolves with the result. Call it from a click.
- `inbox()`: newest first, reactive. `unread()`: count of unread records. `markRead(id?)`: one, or all without an id.
  `clear()`: empties the inbox.
- Events: `notification:show` (`{ id, via }`), `notification:click` (`{ id }`), `notification:read`.

## Example

```tsx
import { notifications, configureNotifications } from "march/managers";

configureNotifications({ native: "hidden", keep: 100 });

export function ExportButton() {
  const n = notifications();
  return (
    <>
      <button on:click={() => n.request()}>Allow desktop alerts</button>
      <button on:click={() => n.notify({ title: "Export ready", body: "report.pdf", onClick: () => open("/files/report.pdf") })}>
        Run export
      </button>
      <span>{n.unread()} unread</span>
    </>
  );
}
```

## Common mistakes

- Calling `request()` on page load: browsers ignore prompts that do not follow a click.
- Expecting a system notification while the tab is visible: with the default config it becomes a toast.
- Changing the config with `configureNotifications` and keeping the old instance in a variable: configuring recreates
  the manager and the inbox starts empty; read `notifications()` each time.
