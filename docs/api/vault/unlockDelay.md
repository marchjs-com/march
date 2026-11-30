`unlockDelay(fails)` tells how long the vault makes someone wait before the next unlock attempt, given how many wrong
passphrases have been tried in a row. It is what slows down guessing: the vault stores the failure count on disk and
refuses new attempts until the time has passed.

## When to use

The vault applies it by itself; you do not call it to protect the vault. Call it to explain the rule in your own UI
("after 3 wrong tries you wait 1 s, then 2 s, 4 s …"), or in tests. For the live remaining time, use `vault.waitMs()`.

## How it works

The result is in milliseconds: `0` for fewer than 3 failures, then `1000 * 2 ** (fails - 3)`, never more than
300 000 (5 minutes). So 3 failures give 1 s, 4 give 2 s, 5 give 4 s, and from 12 failures on it is 5 minutes. A correct
unlock resets the count.

## Parameters and result

- `fails` — the number of wrong tries in a row.
- Returns the wait in ms.

## Example

```ts
import { createVault, unlockDelay } from "march/vault";

const vault = createVault();

// A hint under the unlock form.
export const policy = [3, 4, 5, 8, 12].map((n) => `${n} wrong tries: ${unlockDelay(n) / 1000} s`);
// ["3 wrong tries: 1 s", "4 wrong tries: 2 s", "5 wrong tries: 4 s", "8 wrong tries: 32 s", "12 wrong tries: 300 s"]

// The live countdown for the user is vault.waitMs(): read it inside JSX, `{Math.ceil(vault.waitMs() / 1000)} s`.
```

## Common mistakes

- Using it to enforce a wait yourself: the check is inside `unlock`, which throws `VaultError` `"wait"`.
- Thinking a page reload clears the delay: the count and the time are stored on disk.
