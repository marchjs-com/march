`pull` brings the remote's new commits for the current branch into your work: it fetches, then merges (or rebases) the
branch's upstream into it. It is `git pull`. The result tells you whether it was a fast-forward, a merge commit, or
stopped on conflicts that the user must resolve.

## When to use

- A "Pull" or "Sync" button: **pull**.
- Only downloading, leaving your branches alone: `fetchRemote`.
- Merging a branch you already have: `repo.merge(ref)`.
- Sending your commits: `push`.

## How it works

1. It needs a branch: on a detached HEAD it throws `GitError` `"state"` ("You are not on a branch").
2. It reads `branch.<name>.remote` (default `"origin"`) and `branch.<name>.merge` (default the same branch name) from the
   config; `clone` and `push({ setUpstream: true })` write these.
3. It calls `fetchRemote` for that remote with your options (so `prune`, `depth`, `tags` also work here).
4. If the remote has no such branch it throws `"notfound"`. If your repository has no commits yet, the branch simply
   becomes the remote's (a hard reset) and the result is `{ kind: "fast-forward" }`.
5. Otherwise it runs `repo.merge("<remote>/<branch>")`, or `repo.rebase(...)` with `rebase: true`.

Merging refuses to start over local changes it would overwrite (`GitError` `"dirty"`): ask the user to commit or stash.

## Parameters

`repo: Repo`, and `o`:

- `rebase?: boolean`: replay your commits on top of the remote's instead of making a merge commit. Default false.
- everything `fetchRemote` takes: `auth`, `corsProxy`, `onProgress`, `signal`, `depth`, `tags`, `prune`, …

## Returns

`Promise<MergeOutcome>` (or `{ kind: "fast-forward" }` for an empty repository): `kind` is `"up-to-date"`,
`"fast-forward"`, `"merged"` or `"conflicts"`; `oid` is the new head when one was made; `conflicts` lists the conflicted
paths when `kind` is `"conflicts"`. In the conflict case the repository is mid-operation: show `repo.operation()`, let the
user edit the marked files, then `repo.markResolved(path)` and `repo.continue()`, or `repo.abort()`.

## Example

```ts
import { pull, GITHUB_PROXY, vaultAuth, GitError } from "march/git";

async function sync() {
  try {
    const r = await pull(repo, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault) });
    if (r.kind === "conflicts") return openConflictView(r.conflicts ?? []);
    toast(r.kind === "up-to-date" ? "Already up to date" : "Pulled");
  } catch (e) {
    if (e instanceof GitError && e.code === "dirty") toast("Commit or stash your changes first");
    else throw e;
  }
}
```

## Common mistakes

- Pulling on a branch with no upstream and a differently named remote branch: set it with `repo.setUpstream`.
- Treating `"conflicts"` as an error: the merge is in progress and waiting for the user.
- Pulling with uncommitted edits to files that the remote also changed: you get `"dirty"`.
