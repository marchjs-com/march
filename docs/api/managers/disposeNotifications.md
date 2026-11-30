`disposeNotifications()` shuts the notification manager down. That manager sends one message either as a system
notification (when the tab is hidden and the user allowed it) or as an in-app toast, and keeps an inbox with an unread
count. `disposeNotifications()` closes the system notifications still on screen and forgets the instance and its inbox.
It returns nothing.

## When to use

- Signing out: the previous user's messages must not appear in the next user's inbox.
- Test clean-up with a faked `Notification` class.
- Changing `native`, `toast` or `keep`: **configureNotifications** disposes for you.

## How it works

It calls `close()` on each system notification this manager opened that is still open, and clears the internal set.
It does not touch the browser permission, which stays as the user set it. The inbox (`inbox()`, `unread()`) lives in the
instance and is lost. Toasts already shown are the toast system's, so they are not removed here. Click handlers of
notifications that were closed no longer run. The next `notifications()` call creates a new manager with an empty inbox
and ids starting again at 1.

## Example

```ts
import { notifications, disposeNotifications } from "march/managers";

notifications().notify({ title: "Upload finished", body: "report.pdf" });
console.log(notifications().unread());   // 1

async function signOut() {
  await api.post("/logout");
  disposeNotifications();                // system notifications closed, inbox forgotten
}
```

## Common mistakes

- Using it to mark messages as read: call `markRead()`; dispose forgets them entirely.
- Keeping a notification id across a dispose: ids restart, so an old id may point to a new message.
