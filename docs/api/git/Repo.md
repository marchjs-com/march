`Repo` is one git repository on a `march/fs` file system, and the object you work with in `march/git`. It stages and
commits, shows what changed, makes branches and tags, merges, rebases, stashes, blames lines and keeps remotes. It also
exposes the repository's state as signals, so a source-control panel redraws itself when a commit, checkout or fetch
changes something. The on-disk format is git's own: a folder you work on here opens in desktop git, and the other way round.

## When to use

You rarely write `new Repo(...)`. Get one from `initRepo` (new), `openRepo` (existing) or `clone` (from a remote), then
call methods on it. Talk to remotes with `fetchRemote`, `pull` and `push`, which take a `Repo`. Low-level object work
(`hashObject`, `encodeTree` …) is for tools; app code lives at this level.

## How it works

**Live state** (signals; call them in `effect`, `computed` or JSX and the UI follows):

- `repo.branch()`: the current branch name, or `null` when HEAD is detached.
- `repo.head()`: the commit id HEAD points at, `null` before the first commit.
- `repo.changes()`: `FileChange[]`, each `{ path, staged?, unstaged?, conflicted? }`; `staged` is `"added" | "modified" |
  "deleted"` (index against HEAD), `unstaged` is `"modified" | "deleted" | "untracked"` (folder against index).
- `repo.status()`: a `Map` path → status (`"modified"`, `"added"`, `"untracked"`, `"conflicted"` …) for a file explorer's badges.
- `repo.operation()`: a merge, rebase or cherry-pick stopped on conflicts (`{ kind, … }`), else `null`.
- `repo.version()`: a counter that increases after every operation that changes refs, history or the index; use it as a
  dependency in a history view.

The signals reflect the last `refresh()`. Every Repo method that changes things calls it; call `await repo.refresh()` yourself
after something else edited the folder (a file save, an external tool). `refresh()` walks the folder and applies `.gitignore`.

**Methods**, grouped:

- Staging: `add(paths)` (`"."` stages everything, deletions included), `remove`, `unstage`, `discard` (destructive: it
  deletes untracked files), `stageHunks` / `unstageHunks(path, pick)` for partial staging, `readAt(path, "index" | "work" | rev)`.
- Commits: `commit({ message, amend?, allowEmpty?, author? })` returns the new id; `log({ ref?, limit?, path?, all? })`,
  `decorations()`, `blame(path)`, `changedFiles(a, b)`.
- Branches and tags: `branches()` (with `ahead` / `behind` against upstream), `createBranch`, `deleteBranch`,
  `renameBranch`, `checkout(ref, { create?, force? })`, `reset(ref, "soft" | "mixed" | "hard")`, `tags()`, `createTag`, `deleteTag`.
- Combining work: `merge(ref)`, `rebase(onto)`, `cherryPick(rev)`; when they return `kind: "conflicts"` use
  `markResolved(path)` or `resolveWith(path, "ours" | "theirs")`, then `continue()`, or `abort()`.
- Stash: `stash`, `stashList`, `stashApply`, `stashPop`, `stashDrop`.
- Config and remotes: `getConfig` / `setConfig`, `remotes()`, `addRemote`, `removeRemote`, `setRemoteUrl`, `setUpstream`.
- Low level: `objects`, `refs`, `resolve(rev)`, `flatTree(oid)`, `writeObject`, `fs`, `dir`, `gitdir`.

Operations that would overwrite local work throw `GitError` `"dirty"`; commits with unresolved conflicts throw `"conflict"`.

## Example

```ts
import { openRepo, GitError } from "march/git";

const repo = await openRepo(fs, { author: { name: "Ada", email: "ada@example.com" } });

// A tiny source-control panel in March JSX: it updates itself
function Changes() {
  return (
    <div>
      <p>On {repo.branch() ?? "(detached)"}</p>
      <For each={repo.changes}>{(c) => <div>{c().path} {c().staged ?? c().unstaged}</div>}</For>
      <button on:click={commit}>Commit</button>
    </div>
  );
}

async function commit() {
  try {
    await repo.add(".");
    await repo.commit({ message: "Update" });
  } catch (e) {
    if (e instanceof GitError && e.code === "nothing") toast("Nothing to commit");
    else throw e;
  }
}
```

## Common mistakes

- Reading `repo.changes` without calling it: it is an accessor, `repo.changes()` gives the array.
- Editing files and expecting the signals to update by themselves: call `refresh()`.
- Committing without an author: `"invalid"`; pass `author` or set `user.name` / `user.email`.
- Calling `discard` on a "Clean up" button without a confirmation: it is irreversible.
