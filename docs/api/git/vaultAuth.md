`vaultAuth` builds the `auth` callback that `clone`, `fetchRemote`, `pull`, `push` and `listRemote` accept, with the
tokens kept in a vault. The first time a remote asks for credentials it supplies the saved token for that host; if the
remote still says no, or nothing is saved, it can show your sign-in dialog and remember what the user typed.

## When to use

- Any app that talks to a remote needing a sign-in (private repositories, every push): `auth: vaultAuth(vault, ask)`.
- A fixed token known in code or a test: write the callback yourself, `auth: () => ({ username: "x", password: token })`.
- Public clones need no `auth` at all.

## How it works

`vaultAuth(vault, ask?)` returns `(url, attempt) => Promise<Credentials | undefined>`. March calls it when a request
needs credentials, counting `attempt` from 0, and gives up after a few tries:

1. `attempt === 0`: reads the token saved for `hostOf(url)` with `readToken`. If there is one it is used, with no prompt.
2. `attempt > 0` (the remote rejected the last credentials, or nothing was saved): if you gave `ask`, it is called with
   the host. Whatever it returns is saved with `saveToken` and used. If `ask` returns `undefined` (the user cancelled),
   so does the callback, and the operation fails with a `GitError` of code `"auth"`.
3. The result is `{ username, password }`: `username` is the saved one or `"x-access-token"` (what GitHub expects with a
   token), `password` is the token.

Without `ask`, a rejected or missing token simply fails. The vault must be unlocked for the read and the save.

## Parameters

- `vault: TokenStore`: a `march/vault` vault.
- `ask?: (host: string) => Promise<SavedToken | undefined>`: shows your sign-in UI for `host` and returns `{ token, username? }`, or `undefined` to cancel.

## Returns

`(url: string, attempt: number) => Promise<Credentials | undefined>`: pass it as `auth`.

## Example

```ts
import { clone, push, vaultAuth, GITHUB_PROXY } from "march/git";
import { createVault } from "march/vault";

const vault = createVault();

// Your own dialog: resolves with { token } or undefined when closed
const ask = (host: string) => openTokenDialog(host);

const auth = vaultAuth(vault, ask);
const repo = await clone(fs, "https://github.com/owner/private.git", { corsProxy: GITHUB_PROXY, auth });
await push(repo, { corsProxy: GITHUB_PROXY, auth });   // uses the token saved by the clone
```

## Common mistakes

- Not unlocking the vault first: the read finds nothing, and the user gets asked every time.
- Having `ask` return a token without `token` filled in, or one that is wrong: the next attempt asks again, up to the retry limit.
- Passing the callback's result instead of the callback: `auth: vaultAuth(vault)`, not `vaultAuth(vault)(…)`.
