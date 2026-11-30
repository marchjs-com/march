`forgetToken` deletes the sign-in saved for a git host from the vault. It is the "sign out" of `march/git`: afterwards
`readToken` returns `undefined`, and `vaultAuth` finds nothing to send, so the next clone or push asks the user again.

## When to use

- A "Sign out" button, or after the server says the token is no longer valid (`GitError` code `"auth"`) and you want to
  start clean: **forgetToken**.
- Replacing a token with a new one: just call `saveToken`, it overwrites.
- Wiping everything the vault holds (including AI keys and other secrets): that is the vault's own `reset()`, much more
  than you want here.

## How it works

It removes the entry named `git:<host>` from the vault and resolves when that is done. Removing an entry that does not
exist is harmless. Only that host is touched: a token for `gitlab.com` stays when you forget `github.com`. It does not
revoke the token on the server; the token still works for anyone who has a copy until the user deletes it in the
provider's settings (for GitHub: Settings, Developer settings, Personal access tokens). Say so in your sign-out dialog if the
user may be on a shared computer. Like all vault writes it needs the vault to be unlocked.

## Parameters

- `vault: TokenStore`: the vault that holds it.
- `host: string`: the key, usually `hostOf(url)`.

## Returns

`Promise<void>`.

## Example

```ts
import { forgetToken, hostOf } from "march/git";

async function signOut(vault: TokenStore, repoUrl: string) {
  await forgetToken(vault, hostOf(repoUrl));
  // Next push or pull will ask for a token again through your `ask` callback
}
```

## Common mistakes

- Believing the token is dead once forgotten. It is only gone from the vault; revoke it on the provider to be sure.
- Calling it with the wrong key (a full URL) and seeing nothing change. Use `hostOf`.
- Calling it while the vault is locked.
