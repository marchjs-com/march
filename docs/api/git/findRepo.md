`findRepo` answers "which repository does this path belong to?". Starting at a path, it looks in that folder and then
each parent folder for a `.git` and returns the folder that holds it, or `undefined` when there is none. It is how an
editor that opened `/projects/site/src/app.ts` finds the project root to show its branch and changes.

## When to use

- Mapping an open file or picked folder to its repository root: **findRepo**, then `openRepo(fs, { dir: root })`.
- Deciding whether to show git features or an "Initialise repository" prompt: `undefined` means no repository.
- You already know the folder with `.git`: call `openRepo` straight away.

## How it works

Beginning at `path` (default `"/"`), it checks whether `<dir>/.git/HEAD` exists; if not, it moves to the parent folder
(`dirname`) and repeats, ending at `"/"`. The first folder that has it is returned as an absolute path. Because it needs
`.git/HEAD`, an empty `.git` folder or a `.git` *file* (worktrees, submodules) does not count. It only reads, makes no
`Repo`, and does not follow symlinks specially. The path should be absolute in the given `fs`; a file path works too,
since the first check just fails and the search climbs.

## Parameters

- `fs: FileSystem`: the file system to search.
- `path = "/"`: where to start.

## Returns

`Promise<string | undefined>`: the repository's folder (for example `"/projects/site"`), or `undefined`.

## Example

```ts
import { findRepo, openRepo, initRepo } from "march/git";

async function repoFor(filePath: string) {
  const root = await findRepo(fs, filePath);
  if (!root) return undefined;                // not under version control
  return openRepo(fs, { dir: root });
}

// In a project with /work/site/.git
console.log(await findRepo(fs, "/work/site/src/app.ts"));   // "/work/site"
console.log(await findRepo(fs, "/tmp/notes.txt"));          // undefined
```

## Common mistakes

- Passing a path in the wrong file system (a URL, or a path relative to something else): use paths of the `fs` you give it.
- Treating the result as the file's folder: it is the repository root, possibly several levels up.
- Calling it for every file in a big tree: find the root once per project.
