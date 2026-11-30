`saveToken` stores a sign-in (a token, and optionally a user name) for one git host in a vault. After that,
`vaultAuth` can hand it to `clone`, `fetchRemote`, `pull` and `push` automatically, so the user signs in once per host.

## When to use

- After the user signs in (a pasted personal access token, or the token `githubDeviceFlow` returned): **saveToken**.
- Reading it back for your own UI ("signed in as …"): `readToken`. Signing out: `forgetToken`.
- You do not need to call it when you use `vaultAuth(vault, ask)`: that saves whatever `ask` returns.

## How it works

`vault` is anything with `get`, `set` and `remove` by name (the `TokenStore` shape); a `march/vault` vault fits. The entry
is saved under the key `git:<host>` as the object you pass, so it is encrypted at rest with the user's passphrase, and
the vault must be unlocked or the call rejects. It replaces any earlier entry for that host. March never writes the token to
`localStorage`, a URL or a log; the call returns nothing, so there is no token in what you get back.

## Parameters

- `vault: TokenStore`: where to keep it (`createVault()` from `march/vault`).
- `host: string`: the key, usually `hostOf(url)`, for example `"github.com"`.
- `t: SavedToken`: `{ token, username?, login? }`. `token` is the secret. `username` is what is sent as the HTTP user name
  (GitHub accepts any; when empty, `"x-access-token"` is used). `login` is for display, such as the GitHub account name.

## Returns

`Promise<void>`.

## Example

```ts
import { saveToken, githubUser } from "march/git";
import { createVault } from "march/vault";

const vault = createVault();

async function signIn(token: string) {
  // Check the token first, then keep it with the account name for display
  const me = await githubUser({ token });
  await saveToken(vault, "github.com", { token, login: me.login });
}
```

## Common mistakes

- Saving while the vault is locked: the call fails; unlock first (`vault.unlock(passphrase)`).
- Putting a token in `localStorage` as well "for convenience".
- Using the full URL as `host`: then `vaultAuth` will not find it. Use `hostOf(url)`.
