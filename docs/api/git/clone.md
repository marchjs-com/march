`clone` copies a remote repository into a file system: it makes a new repository, remembers the remote as `origin`,
downloads the history, and checks the default branch out so the files appear in the folder. It is `git clone`, and it
works inside a browser on any `march/fs` file system (memory, IndexedDB, OPFS, a folder on the user's disk).

## When to use

- Getting a project from GitHub or any git server into the app: **clone**.
- The folder already holds a repository: `openRepo`. A new empty one: `initRepo`.
- Only updating an existing clone: `fetchRemote` or `pull`.

## How it works

It runs, in order: `initRepo` in `o.dir` (default `"/"`; it throws `GitError` `"exists"` if a repository is already
there), `repo.addRemote(remote, url)`, `fetchRemote` (the whole history, or the latest `depth` commits), then points HEAD
and a local branch at the remote branch, sets that branch's upstream (so `pull` and `push` know where to go), and
hard-resets so the files are written to the folder. `branch` picks which branch to check out; otherwise the server's
default is used. An empty remote repository leaves you with an empty repository on that branch name. If it fails midway
(network, wrong credentials), the `.git` it made is removed again, so you can simply try again.

In a page, GitHub needs `corsProxy: GITHUB_PROXY`. Credentials come from `auth(url, attempt)`, called with attempt 0
first (use saved credentials silently), then 1, 2 after the server answers 401 or 403 so a sign-in dialog can ask. Pass
`vaultAuth(vault, ask)` to do this with `march/vault`. Credentials inside the URL are used first, for this clone only: the remote URL written to `.git/config` has them
removed, and later `fetchRemote`, `pull` and `push` sign in through `auth`. Still, prefer `auth` over a token in the URL.

## Parameters

`fs: FileSystem`, `url: string`, and `o`:

- `dir?`: the repository folder (RepoOptions), default `"/"`. `author?: { name, email }`: for later commits.
  `now?: () => number`: clock for tests.
- `branch?: string`: branch to check out. `depth?: number`: shallow clone. `remote?: string`: remote name, default `"origin"`.
- `auth`, `corsProxy`, `http`, `onProgress`, `onMessage`, `signal`: described above; `onProgress` phases are
  `connecting`, `receiving`, `indexing`, `checking out`, `done`; `signal` aborts.

## Returns

`Promise<Repo>`: ready to use. Throws `GitError`: `"auth"`, `"network"`, `"notfound"` (no such repository), `"exists"`.

## Example

```ts
import { clone, vaultAuth, GITHUB_PROXY } from "march/git";
import { memoryFs } from "march/fs";

const fs = memoryFs();
const repo = await clone(fs, "https://github.com/owner/repo.git", {
  corsProxy: GITHUB_PROXY,
  auth: vaultAuth(vault, askForToken),
  author: { name: "Ada", email: "ada@example.com" },
  depth: 1,                                     // latest commit only: fast
  onProgress: (p) => console.log(p.phase, p.loaded, p.total),
});
console.log(repo.branch(), await fs.readdir("/"));
```

## Common mistakes

- Forgetting `corsProxy` for GitHub in a page.
- Cloning into a folder that already has a `.git`: it fails with `"exists"`.
- Forgetting `author` and then failing at the first commit with `"invalid"` ("Set an author"); set it here or in `.git/config`.
