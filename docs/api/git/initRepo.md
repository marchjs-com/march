`initRepo` makes a new, empty git repository in a folder of a `march/fs` file system and returns it as a `Repo`. It is
`git init`: it creates the `.git` folder with the files git expects, and points HEAD at a branch that does not have a
commit yet. The folder can then be opened with desktop git too, because the layout is git's own.

## When to use

- Starting version control for a project that has none: **initRepo**, then `repo.add(".")` and `repo.commit(...)`.
- Getting a copy of an existing remote repository: `clone`, which calls `initRepo` for you.
- A folder that already has `.git`: `openRepo` (calling `initRepo` there throws `"exists"`).

## How it works

It checks `<dir>/.git/HEAD`; if it exists the call throws `GitError` `"exists"`. Otherwise it creates
`objects/info`, `objects/pack`, `refs/heads`, `refs/tags` and `info` under `.git`, writes `HEAD` (`ref: refs/heads/<branch>`),
a `config` (`bare = false`, `filemode = false`, `logallrefupdates = true`), a `description` and `info/exclude`. No commit
is made and the branch ref does not exist yet; it appears with your first commit. The returned `Repo` has already
refreshed its live signals (so `repo.branch()` reads the branch name and `repo.changes()` lists every file as untracked).
Nothing about the files already in the folder changes.

## Parameters

`fs: FileSystem`, and `o`:

- `dir?: string`: the working folder, default `"/"` (an absolute path in `fs`).
- `defaultBranch?: string`: the first branch name, default `"main"`.
- `author?: { name, email }`: used for commits; without it, set `user.name` and `user.email` in the config or the first commit fails.
- `now?: () => number`: a clock (milliseconds), mostly for tests.

## Returns

`Promise<Repo>`.

## Example

```ts
import { initRepo } from "march/git";
import { memoryFs } from "march/fs";

const fs = memoryFs({ "/index.html": "<h1>Hello</h1>\n" });

const repo = await initRepo(fs, { author: { name: "Ada", email: "ada@example.com" } });
await repo.add(".");
await repo.commit({ message: "First commit" });

console.log(repo.branch(), repo.head());   // "main" and the new commit id
```

## Common mistakes

- Calling it on an existing repository and not handling `"exists"`; use `openRepo` or check with `findRepo` first.
- Forgetting the author: the first `commit` throws `"invalid"`.
- Expecting a first commit or a README; the repository starts empty.
