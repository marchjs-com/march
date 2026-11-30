`SourceControl` is the git panel of an IDE: one side panel in which a developer sees what changed, stages and commits it,
browses history, switches and merges branches, stashes work, and talks to GitHub. It is built on `march/git`, which
implements git in the browser on top of a `march/fs` file system, so no server or command line is involved.

## When to use

- An in-browser editor or IDE that works with real repositories (MarchIDE's `layout: project` uses it as its Source Control
  activity).
- Any app that lets people edit files and wants history, branches and sync without writing git UI.
- Not a general "version history of a document" widget: it speaks git. For a simple undo / revision list use UndoRedo or your
  own list.

## How it works

You open or create a repository with `march/git` (`openRepo`, `initRepo`, `clone`) over a file system, and give it to the panel
as `repo` (the repository itself or an accessor / signal of one). `repo` can change: the panel follows it. It reads the repo's
signals (changes, version) and refreshes when the window gets focus or the file system reports a change. Every action runs
through one busy line, so two git operations never overlap, and errors become toasts; a missing author is asked once
and saved.

What the panel contains (each section can be hidden or reordered with `views`):

- **Header**: branch picker (switch, new branch, check out a remote branch as a tracking branch), sync (shows commits behind
  and ahead; pulls, then pushes), refresh, and a menu with fetch, pull, pull (rebase), push, force push, stash, tag, add
  remote, create a GitHub repository, open a pull request and clone.
- **Commit box**: message (Ctrl/⌘+Enter commits; with Shift it commits and pushes), Commit, Commit & push, Amend. With nothing
  staged it offers to stage everything first.
- **Changes**: conflicts, staged and unstaged files with status letters (A added, M modified, D deleted, U untracked, R renamed, !
  conflict). A row opens its diff with Stage / Unstage / Discard **per hunk**. A conflicted file opens a **resolver**: keep
  current, take incoming or keep both, per conflict.
- An **operation banner** while a merge, rebase or cherry-pick waits on conflicts: Continue or Abort.
- **History**: the commit graph with branch and tag chips; a commit shows its files and actions (check out, branch here,
  cherry-pick, tag, reset, copy id).
- **Branches** (local, remote, tags, remotes) and **Stashes** (apply, pop, drop).
- **GitHub**: sign in with a pasted token, or with the device flow if you give `githubClientId`; create a repository and push;
  open a pull request. Tokens go to `vault` and are never shown again.

## Props

- `repo`: the repository, or an accessor of one. Without a repo the panel offers "Initialize" and "Clone".
- `onInit`: makes a new repository (call `initRepo` on your file system and set `repo`).
- `onClone(url, options)`: clones a URL (call `clone` with the options and set `repo`).
- `vault`: a `march/vault` token store, unlocked by your app. Without it the user is asked for credentials at each sign-in.
- `corsProxy`: a CORS proxy for github.com's git endpoints when running in a page (`GITHUB_PROXY` from `march/git`).
- `githubClientId`: an OAuth app's client id for "Sign in with GitHub" (device flow).
- `author`: `{ name, email }` for new commits; otherwise the repository's `user.name` / `user.email`.
- `onOpenFile(path)`: open a file in your editor (a row's "Open file").
- `onOpenDiff({ title, path, left, right })`: show a diff in your own editor; without it diffs open inline.
- `onFilesChanged()`: called after a checkout, pull, merge, stash or discard changed files; re-read your tree and editors.
- `views`: the sections shown, in order (default `changes`, `history`, `branches`, `stashes`); `view`: the first one.
- `motion`: enter animations (default `true`; reduced motion is always honoured).
- `historyLimit`: commits loaded at first (default 200; "Load more" adds as many).
- `labels`: own texts for the tabs and main buttons (`changes`, `history`, `branches`, `stashes`, `message`, `commit`,
  `commitPush`, `amend`, `staged`, `unstaged`, `conflicts`, `noChanges`, `noRepo`, `init`, `clone`, `sync`, `fetch`, `pull`, `push`).
- `height`: a CSS length; default fills the parent. `class`: extra classes on the root (`m-scm`).

## Example

```tsx
import { signal } from "march";
import { SourceControl } from "march/components/composite/source-control";
import { openRepo, initRepo, clone, GITHUB_PROXY } from "march/git";
import { createVault } from "march/vault";

// fs: any march/fs FileSystem (IndexedDB, a local folder...)
const repo = signal(await openRepo(fs).catch(() => null));

<SourceControl
  repo={repo}
  vault={createVault()}                        // GitHub tokens are kept encrypted here
  corsProxy={GITHUB_PROXY}                     // github.com's git endpoints from a page
  onInit={async () => repo.set(await initRepo(fs))}
  onClone={async (url, o) => repo.set(await clone(fs, url, o))}
  onOpenFile={(path) => editor.open(path)}
  onFilesChanged={() => explorer.reload()}
/>
```

## Accessibility and keyboard

Every row is a button with `aria-expanded` (Enter or Space opens it). Row actions are labelled icon buttons that also appear
on keyboard focus. The busy line is a polite live region and the operation banner an alert. Dialogs use Dialog (focus trap,
Escape closes, labelled fields, Enter submits). Ctrl/⌘+Enter in the message box commits.

## Common mistakes

- Ignoring `onFilesChanged`: after a checkout or pull your file tree and open editors show stale files unless you
  re-read them.
- Calling GitHub from a page without `corsProxy`: browsers block the requests.
- Putting a token in `labels` or props; use `vault`. The panel never displays stored tokens.
- Forgetting a height: the panel fills its parent, so the parent needs a size.
