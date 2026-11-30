`listRemote` asks a git server what it has, without downloading any objects: every branch and tag with the commit it
points to, which branch is the default, and what the server supports. It is `git ls-remote`. Use it to look before you
clone, to check that a URL and its credentials work, or to offer a branch list in a dialog.

## When to use

- "Is this URL a git repository, and which branches does it have?": **listRemote**.
- Getting the contents: `clone` (new folder) or `fetchRemote` (existing repository).
- The branches of a repository you already cloned: `repo.branches()` (local data, no network).

## How it works

It sends `GET <url>/info/refs?service=git-upload-pack` over git's smart HTTP protocol (version 1) and parses the reply:
the first line carries the server's capabilities, each following line is `<oid> <ref name>`. Annotated tags appear twice
in the wire format (`v1` and `v1^{}`); the second becomes `peeled` on the first, the commit the tag finally points to.
`head` is the default branch from the server's `symref=HEAD:` capability (for example `"refs/heads/main"`). If the
answer is not a git advertisement at all, it throws `GitError("network", "... did not answer as a git server")`.
Authentication is attempted through `o.auth` as described for `clone`; embedded credentials in the URL
(`https://user:token@host/…`) are used first and never sent as part of the visible URL.

## Parameters

- `url: string`: the repository URL (a trailing `/` is ignored).
- `o: RemoteOptions = {}`: `auth`, `corsProxy`, `http`, `onProgress`, `onMessage`, `signal`; see `clone`.
- `service = "git-upload-pack"`: use `"git-receive-pack"` to see what a push would face (`push` does this itself).

## Returns

`Promise<RemoteInfo>`:

- `refs: RemoteRef[]`: `{ name, oid, peeled? }` with full names (`refs/heads/main`, `refs/tags/v1`).
- `head?: string`: the default branch ref, when the server tells.
- `caps: Set<string>`: capability names such as `"side-band-64k"`, `"shallow"`, `"ofs-delta"`.

## Example

```ts
import { listRemote, GITHUB_PROXY } from "march/git";

const info = await listRemote("https://github.com/owner/repo.git", { corsProxy: GITHUB_PROXY });

const branches = info.refs
  .filter((r) => r.name.startsWith("refs/heads/"))
  .map((r) => r.name.slice("refs/heads/".length));
console.log(branches, "default:", info.head?.replace("refs/heads/", ""));
// Shallow clones need server support
console.log(info.caps.has("shallow"));
```

## Common mistakes

- Using it as a connectivity check from a page without `corsProxy` for GitHub: the browser blocks it.
- Expecting short names. `refs` holds full ref names.
- Treating an empty repository as an error: it answers with capabilities and no refs.
