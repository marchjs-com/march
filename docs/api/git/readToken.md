`readToken` looks up the sign-in `saveToken` stored for a host and returns it, or `undefined` when there is none. Use it
to show the user's state ("signed in to github.com as ada") and to decide whether to ask for a token at all.

## When to use

- Deciding between showing a sign-in form and going straight on: **readToken**.
- Letting `clone` / `push` fetch the token by themselves: do not call it; pass `auth: vaultAuth(vault)` and it reads the
  token for you.
- Removing the saved sign-in: `forgetToken`.

## How it works

It asks the vault for the entry named `git:<host>` and returns what was stored: `{ token, username?, login? }`. The
result is `undefined` when nothing is saved for that host. It also returns `undefined` when the read fails, for example
because the vault is locked, so a locked vault looks the same as "not signed in": check the vault's `state()` first if
you must tell them apart, and offer to unlock. It never reaches the network, and it does not check that the token still
works: for that call `githubUser({ token })`.

## Parameters

- `vault: TokenStore`: the vault to read.
- `host: string`: the key, usually `hostOf(url)`.

## Returns

`Promise<SavedToken | undefined>`.

## Example

```ts
import { readToken, hostOf } from "march/git";

async function signedInAs(vault: TokenStore, repoUrl: string) {
  const saved = await readToken(vault, hostOf(repoUrl));
  // The label is for display only; the secret stays in `saved.token`
  return saved ? (saved.login ?? saved.username ?? "a saved token") : undefined;
}
```

## Common mistakes

- Printing or logging the returned object: it contains the token. Show `login` only.
- Reading "undefined" as "never signed in" while the vault is locked.
- Assuming a saved token is valid. Tokens expire or get revoked; handle `GitError` code `"auth"` on use.
