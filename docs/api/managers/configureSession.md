`configureSession` sets the rules of the signed-in session: how long it lasts, when to warn before it ends, whether
activity extends it, and what happens when it runs out. The session manager (`session()`) keeps one deadline, shared by
every open tab: extending in one tab extends all, signing out in one signs out all. It does not sign anyone in; you
call `start()` after your own login and it counts down from there.

## When to use

- Your server session lasts a known time (15 minutes, 8 hours) and the interface must match it, with a "stay signed
  in?" warning and a sign-out when time is up.
- You want the session to extend only on explicit action, not on activity: `extendOnActivity: false`.
- Using `session().remaining()` in a status bar with the default 30 minutes needs no configuration.

## How it works

`configureSession(config)` merges the options and disposes the live manager (the timer and storage listener are
removed); the next `session()` call builds a new one. A running session is picked up again from `storageKey` if that is
set, so its deadline survives; with `null` it is lost. While active, a one-second tick updates `remaining()`, turns
`warning()` true inside the last `warnBefore` ms and, at zero, ends the session, sets `expired()` and calls `onExpire`
once. With `extendOnActivity`, activity from the idle manager pushes the deadline to now + duration, at most once per
`extendEvery` ms. During the warning, activity does not extend it; the person must act through `extend()`.

## Parameters

- `config.duration` — session length in ms. Default `1800000` (30 minutes). `start(ms)` can override it.
- `config.warnBefore` — `warning()` becomes true this many ms before the end. Default `120000` (2 minutes).
- `config.extendOnActivity` — activity extends the session (not during the warning). Default `true`.
- `config.extendEvery` — minimum ms between two activity extensions. Default `30000`.
- `config.storageKey` — `localStorage` key that shares the deadline between tabs; `null` is this tab only. Default
  `"m.session"`.
- `config.onExpire` — `() => void` called once when time runs out (sign out, redirect). Default `null`.

## Returns

Nothing (`void`).

## Example

```tsx
import { configureSession, session } from "march/managers";
import { Dialog, Button } from "march/ui";

configureSession({ duration: 15 * 60_000, warnBefore: 60_000, onExpire: () => signOut() });
// after a successful login
session().start();

<Dialog open={session().warning} title="Still there?">
  <p>You will be signed out in {Math.ceil(session().remaining() / 1000)} s.</p>
  <Button on:click={() => session().extend()}>Stay signed in</Button>
</Dialog>
```

## Common mistakes

- Forgetting `start()`: nothing counts down until you call it.
- Expecting this to match the server: the server decides the real expiry; keep `duration` in line with it.
- Reconfiguring during a session: the timer restarts from the shared deadline, if `storageKey` is set.
