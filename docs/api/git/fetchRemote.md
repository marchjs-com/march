`fetchRemote` downloads what a remote repository has that yours lacks and updates your remote-tracking branches
(`origin/main` …) and tags. It is `git fetch`. It never changes your own branches or your files: that is the difference
from `pull`, and why it is always safe to run, for example on a timer to show "3 commits behind".

## When to use

- Refreshing what the remote has, then deciding what to do: **fetchRemote**, then `repo.branches()` for ahead / behind.
- Fetch and merge in one step: `pull`.
- A first copy into an empty folder: `clone`, which calls this for you.
- Only looking at the refs: `listRemote` (downloads no objects).

## How it works

1. It reads the remote URL from `remote.<name>.url` in the repository's config, or uses `o.url`, then calls `listRemote`.
2. It collects the remote's branches (and tags unless `tags: false`) whose commits you do not have, and asks the server
   for exactly those, telling it which commits you already have so only the new objects travel (as one pack, which is
   written to the object store and indexed). `depth` asks for a shallow history of that many commits and needs a
   server that supports it, else a `GitError` code `"invalid"`.
3. It points `refs/remotes/<remote>/<branch>` at each remote branch, creates missing tags, and with `prune` removes
   remote-tracking branches that no longer exist on the server. It sets `refs/remotes/<remote>/HEAD` to the remote's
   default branch.
4. It calls `repo.refresh()` so live signals update.

Progress goes to `onProgress` (phases `connecting`, `receiving`, `indexing`, `done`, with counts when the server reports them).

## Parameters

`repo: Repo`, and `o`:

- `remote?: string`: the remote name, default `"origin"`.
- `url?: string`: fetch from this URL instead of the configured one.
- `depth?: number`: limit history to this many commits.
- `tags?: boolean`: fetch tags; default true. `prune?: boolean`: drop vanished remote-tracking branches.
- `auth`, `corsProxy`, `http`, `onProgress`, `onMessage`, `signal`: as in `clone`.

## Returns

`Promise<FetchResult>`: `{ updated, objects, head?, defaultBranch? }`. `updated` lists changed refs as `{ ref, old?, oid }`,
`objects` is how many objects arrived, `head` is the remote HEAD's commit and `defaultBranch` its short name. It throws
`GitError` `"notfound"` when the remote does not exist, plus the usual `"auth"` and `"network"`.

## Example

```ts
import { fetchRemote, GITHUB_PROXY, vaultAuth } from "march/git";

const result = await fetchRemote(repo, {
  corsProxy: GITHUB_PROXY,
  auth: vaultAuth(vault),
  prune: true,
  onProgress: (p) => setStatus(p.phase),
});
console.log(`${result.updated.length} refs updated, ${result.objects} objects`);

const main = (await repo.branches()).find((b) => b.current);
console.log("behind:", main?.behind ?? 0);
```

## Common mistakes

- Expecting your files to change. Fetch only moves `refs/remotes/*`; use `pull` or `repo.merge("origin/main")`.
- Using `depth` on a repository that you later want full history for: it is stored as a shallow clone (`.git/shallow`).
- Ignoring the progress callback on large repositories: the UI looks frozen.
