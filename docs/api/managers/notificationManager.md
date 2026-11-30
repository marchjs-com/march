`notificationManager` is the lifecycle handle of the notification manager: the object that creates, configures and shuts
down the instance that `notifications()` returns. Most code never needs it; `notifications()` and
`configureNotifications()` are shortcuts onto it. Reach for it when you need to know whether the instance exists, read the
current options, or hand a manager to generic code (a devtools list of managers, a test helper).

## When to use

- `notifications()` to show messages and read the inbox.
- `configureNotifications(opts)` to change options. It is `notificationManager.configure(opts)`.
- `notificationManager` itself for `alive()`, `config()` and `dispose()`.

## Members

- `name`: `"notification"`, the prefix of its events (`notification:show`).
- `get()`: the instance; created on the first call. It is reactive: a binding that read it follows a re-configured
  instance.
- `alive()`: `true` while an instance exists (created and not disposed).
- `config()`: the current options, merged with the defaults: `native` (`"hidden"`), `toast` (March's toast), `keep` (50).
- `configure(partial)`: merges options. A live instance is disposed (open system notifications are closed) and the next
  `get()` creates a new one with the new options. The inbox does not carry over.
- `dispose()`: closes open system notifications and forgets the instance. The next `get()` starts a fresh one.

## Example

```ts
import { notificationManager, configureNotifications } from "march/managers";

configureNotifications({ native: "always" });

console.log(notificationManager.config().native); // "always"
console.log(notificationManager.alive());         // false until the first notifications() call

notificationManager.get().notify({ title: "Hello" });
console.log(notificationManager.alive());         // true

notificationManager.dispose();                     // e.g. on sign-out: the inbox is dropped
```

## Common mistakes

- Calling `dispose()` or `configure()` and expecting the inbox to survive.
- Using it to show notifications: call `notifications().notify(...)`.
