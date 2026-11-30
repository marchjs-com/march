`hostOf` returns the host part of a URL: `hostOf("https://github.com/owner/repo.git")` is `"github.com"`. March uses it
as the key under which a git token is kept, so one saved sign-in covers every repository on that host.

## When to use

- Building the `host` argument for `saveToken`, `readToken` and `forgetToken` from a repository URL: **hostOf**.
- Telling which sign-in a clone URL needs (show "Sign in to github.com" before asking for a token).
- Getting the owner and repository name of a GitHub URL: that is `parseGithubUrl`, not this.

## How it works

It parses the text with `new URL(url)` and returns its `host`: the host name plus the port when one is present
(`"git.example.com:8443"`; the default port of the scheme is dropped). If the text is not a valid absolute URL, for
example it is already a bare host like `"github.com"` or `"owner/repo"`, it returns the text unchanged instead of
throwing. The user name and password of a URL like `https://me:secret@host/…` are not part of the host, so the result is
safe to display and to use as a storage key.

## Parameters

- `url: string`: a URL, or a host.

## Returns

`string`: the host (with port, if any), or the input when it could not be parsed.

## Example

```ts
import { hostOf, readToken } from "march/git";

hostOf("https://github.com/owner/repo.git");   // "github.com"
hostOf("https://git.example.com:8443/x.git");  // "git.example.com:8443"
hostOf("github.com");                          // "github.com" (not a URL: returned as is)

// Is there already a saved sign-in for this repository's host?
const saved = await readToken(vault, hostOf(repoUrl));
if (!saved) showSignIn(hostOf(repoUrl));
```

## Common mistakes

- Expecting `"owner/repo"` to give a host. It comes back unchanged because it is not a URL.
- Mixing hosts in the vault: always derive the key with `hostOf`, so `github.com` and `https://github.com/…` end up on the same entry.
