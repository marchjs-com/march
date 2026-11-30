`disposeSession()` stops the session manager's machinery in this tab: the one-second timer, the `storage` listener that
keeps tabs in step, and the subscription to user activity. It does not sign anyone out.

## When to use

- In tests, to reset the timer and listeners between cases.
- When the part of the app that runs the session is unmounted (a hot reload, a host page that removes your widget).
- Not to sign the user out: use `session().end()`, which clears the deadline here and in the other tabs. Not to change
  the duration either: `configureSession({ duration })` disposes and re-creates for you.

## How it works

The session manager is a lazily created singleton (`defineManager`). Disposing it runs the instance's cleanup (clears
the interval, removes the `storage` listener, unsubscribes from the idle manager's activity), forgets the instance and
emits `session:dispose` on the `managers` channel. Bindings that read through `session()` follow the new instance.

The deadline is not removed. It is kept in `localStorage` (key `m.session` by default), so the next `session()` call
reads it back: if the stored deadline is still in the future, the new instance continues that session with a correct
`remaining()`. Other tabs see no change, because disposing writes nothing and emits no `end`.

While the manager is disposed the timer is gone, so `session:warn` and `session:expire` do not fire and `onExpire` is
not called. If the stored deadline has passed by the time the manager is used again, the new instance does not resume
it: `active()` is `false` and `onExpire` does not run for that old session.

## Returns

`void`.

## Example

```ts
import { session, configureSession, disposeSession } from "march/managers";

configureSession({ duration: 15 * 60_000, onExpire: () => location.assign("/login") });
session().start();

// leaving the authenticated area of the app: stop ticking, keep the stored deadline
export function leaveApp(): void {
  disposeSession();
}
```

## Common mistakes

- Calling `disposeSession()` on sign-out. The session would still be valid after the next page load. Call
  `session().end()` instead.
- Assuming the warning or the expiry still happens while the manager is disposed. Nothing runs until it is used again.
