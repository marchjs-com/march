`session()` returns the session manager's instance. It keeps track of how long the signed-in session still lasts: a
deadline, a countdown, a warning shortly before it ends, an optional extension while the user is active, and the same
deadline in every open tab of your app. It does not sign anyone in or talk to a server: you start it after your own
login, and give it an `onExpire` callback that signs out.

## When to use

- "You will be signed out in 2 minutes. Stay signed in?" dialogs.
- Signing the user out after a period of inactivity, in all tabs at once.
- Showing the remaining time (`remaining()`), for example on a banking or admin screen.
- Refreshing tokens on the server: that is the job of your auth code; call `extend()` after a successful refresh.

## How it works

Nothing runs until `start()`. `start(duration?)` sets the deadline to now plus the configured `duration` (default 30
minutes; or the one you pass). While the session is active a one-second tick updates `remaining()` and checks the
deadline.

- `warning()` is true while `remaining()` is positive and at most `warnBefore` (default 2 minutes). The `session:warn`
  event fires once when the window is entered.
- At the deadline the session expires once: `expired()` becomes true, `active()` false, `session:expire` fires and
  `onExpire` runs. `start()` begins a new one.
- `extend()` moves the deadline to now plus the duration (nothing happens if no session is active). With
  `extendOnActivity` (default true) user activity reported by the idle manager extends the session automatically, at most
  once per `extendEvery` (30 s), but never during the warning: then only an explicit `extend()` counts, so a mouse wiggle
  does not hide the dialog the user must answer.
- `end()` is sign-out: it ends the session here and in the other tabs.
- Tabs share the deadline through `localStorage` under `storageKey` (default `"m.session"`; `null` = this tab only), so
  extending in one tab extends all, and a tab opened later joins a running session.

Events: `session:start`, `session:extend` (`{ expiresAt }`), `session:warn` (`{ remaining }`), `session:expire`,
`session:end`.

## Example

```tsx
import { session, configureSession } from "march/managers";
import { Dialog, Button } from "march/ui";

configureSession({
  duration: 30 * 60_000,
  warnBefore: 2 * 60_000,
  onExpire: () => { signOut(); location.assign("/login"); },
});

// After a successful sign-in:
session().start();

export function SessionGuard() {
  const s = session();
  return (
    <Dialog open={s.warning} title="Still there?">
      <p>You will be signed out in {Math.ceil(s.remaining() / 1000)} s.</p>
      <Button on:click={() => s.extend()}>Stay signed in</Button>
    </Dialog>
  );
}
```

## Common mistakes

- Expecting sign-out to happen by itself: provide `onExpire`.
- Forgetting `start()` after login; or calling it again on every page and resetting the clock.
- Treating this as security: the deadline is in the browser; the server must also expire the session.
