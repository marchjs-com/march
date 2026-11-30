`openRepo` opens the git repository that already lives in a folder and returns it as a `Repo`. It works on a repository
made by `initRepo` or `clone`, and equally on one made by desktop git, when you point a file system (for example a
folder the user picked from their disk) at it.

## When to use

- Reopening a project the user worked on before (a folder in IndexedDB / OPFS, or one picked from the disk): **openRepo**.
- The folder may be a subfolder of a repository: find the root with `findRepo(fs, path)`, then `openRepo(fs, { dir })`.
- No repository yet: `initRepo`. Copy from a remote: `clone`.

## How it works

It checks that `<dir>/.git/HEAD` exists; otherwise it throws `GitError` `"notfound"` ("No git repository in ..."). Then it
constructs the `Repo` and runs `refresh()`, which reads HEAD, the index, `.gitignore` rules and the working folder, so
`repo.branch()`, `repo.head()`, `repo.status()` and `repo.changes()` hold real values when the promise resolves. Only the
`.git` folder in `dir` itself is considered: it does not search upwards (that is `findRepo`) and it ignores `.git` *files*
used for worktrees or submodules. Opening many times is cheap and does not lock anything; two `Repo` objects on the
same folder do not know about each other's changes until you call `refresh()` on the other.

## Parameters

`fs: FileSystem`, and `o`:

- `dir?: string`: the repository folder (where `.git` is), default `"/"`.
- `author?: { name, email }`: for commits; otherwise `user.name` / `user.email` from `.git/config` are used.
- `now?: () => number`: a millisecond clock for tests.

## Returns

`Promise<Repo>`.

## Example

```ts
import { openRepo, findRepo, GitError } from "march/git";

// The user picked /projects/site/src: where does its repository start?
const root = await findRepo(fs, "/projects/site/src");   // "/projects/site" or undefined

try {
  const repo = await openRepo(fs, { dir: root ?? "/" });
  console.log(repo.branch(), repo.changes().length, "changed files");
} catch (e) {
  if (e instanceof GitError && e.code === "notfound") offerToInit();
  else throw e;
}
```

## Common mistakes

- Passing a subfolder as `dir`: it must be the folder that contains `.git`.
- Keeping an old `Repo` after another tool changed the folder: call `await repo.refresh()`.
- Expecting `"notfound"` for a corrupt repository: only the missing `.git/HEAD` is checked.
