`VaultError` is the error that `march/vault` throws when a call cannot be done for a reason you can act on: the vault
is locked, a passphrase is too short, tries are being slowed down. It extends `Error`, and carries a machine-readable
`code` so your UI can react (show the unlock form, show a countdown) instead of parsing messages.

## When to use

Catch it around vault calls and branch on `code`. Other errors (a broken browser, no WebCrypto) are plain `Error`s.

## Fields

- `code` — one of:
  - `"locked"` — `get`, `set`, `has`, `remove` or `names` while the vault is locked. Unlock first.
  - `"exists"` — `create` on a vault that already exists. Unlock it, or `reset()` it.
  - `"missing"` — `unlock` or `changePassphrase` when no vault was created yet. Call `create`.
  - `"short"` — the passphrase has fewer characters than `minLength` (default 10) in `create` or `changePassphrase`.
  - `"wait"` — `unlock` during the slow-down after wrong tries. `retryIn` says how long to wait.
  - `"wrong"` — `changePassphrase` got a wrong current passphrase. (`unlock` returns `false` instead of throwing.)
  - `"hint"` — the hint would give the passphrase away, so it is refused.
- `retryIn` — with `"wait"`, the milliseconds until the next try is allowed; `0` for the other codes.
- `message` — an English sentence for logs, not for users. `name` is `"VaultError"`.

## Example

```ts
import { createVault, VaultError } from "march/vault";

const vault = createVault();

export async function tryUnlock(passphrase: string): Promise<string> {
  try {
    return (await vault.unlock(passphrase)) ? "ok" : "Wrong passphrase";
  } catch (e) {
    if (e instanceof VaultError && e.code === "wait") return `Try again in ${Math.ceil(e.retryIn / 1000)} s`;
    if (e instanceof VaultError && e.code === "missing") return "Create a vault first";
    throw e; // not ours
  }
}
```

## Common mistakes

- Checking `e.message` text; use `e.code`.
- Using `instanceof` across two copies of the library; checking `e.name === "VaultError"` also works there.
- Expecting a wrong passphrase in `unlock` to be a `VaultError`: it is `false`.
