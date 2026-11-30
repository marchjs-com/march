# SourceControl

The git panel of an IDE, on `march/git`: everything a developer does with git day to day, in one calm side panel —
MarchIDE's `layout: project` shows it as its Source Control activity.

```tsx
import { SourceControl } from "march/components/composite/source-control";
import { openRepo, initRepo, clone, GITHUB_PROXY } from "march/git";
import { createVault } from "march/vault";

const repo = signal(await openRepo(fs).catch(() => null));   // fs: any march/fs FileSystem (IndexedDB, a local folder…)
<SourceControl
  repo={repo}
  vault={createVault()}                       // GitHub tokens are kept encrypted here
  corsProxy={GITHUB_PROXY}                    // github.com's git endpoints from a page
  onInit={async () => repo.set(await initRepo(fs))}
  onClone={async (url, o) => repo.set(await clone(fs, url, o))}
  onOpenFile={(path) => editor.open(path)}
  onFilesChanged={() => explorer.reload()} />
```

- **Header**: branch picker (switch, new branch, check out a remote branch as a tracking branch), sync (↓ behind,
  ↑ ahead: pull, then push), refresh, and a menu with fetch, pull, pull (rebase), push, force push, stash, tag,
  add remote, create a GitHub repository, open a pull request, clone.
- **Commit box**: message (Ctrl+Enter commits, Ctrl+Shift+Enter commits and pushes), Commit, Commit & push, Amend.
  With nothing staged it offers to stage everything first. The author comes from `author`, else the repository's
  `user.name` / `user.email`, asked once and saved.
- **Changes**: merge conflicts, staged and unstaged files with status letters (A M D U !). A row opens its diff
  with **Stage hunk** / **Unstage hunk** per block; row actions open the file, discard, stage or unstage; the group
  headers stage, unstage or discard all. A conflicted file opens the **resolver**: keep current, take incoming or keep
  both for each conflict, or take one side for the whole file.
- **Operation banner** while a merge, rebase or cherry-pick waits on conflicts: Continue / Abort.
- **History**: every branch's commits with the lane graph, branch and tag chips, author and time; a commit shows its
  message, files (click: diff) and actions: check out, branch here, cherry-pick, tag, reset here, copy id.
- **Branches**: local and remote branches with ahead / behind, switch, merge into current, rebase onto, delete; tags;
  remotes (add, remove).
- **Stashes**: apply, pop, drop.
- **GitHub**: sign in with a pasted token (or the device flow with `githubClientId`), create a repository and push,
  open a pull request. Tokens go to `vault` and are never shown again.

## Accessibility

Every row is a button with `aria-expanded` (Enter / Space opens it); row actions are labelled icon buttons that also
appear on keyboard focus; the busy line is a polite live region and the operation banner an alert; dialogs are
Dialog's own (focus trap, Escape, labelled fields through Field, Enter submits). Motion: rows and diffs fade in on the
motion engine; `motion={false}` turns it off and reduced motion is always honoured.

## Props

| Prop | |
|---|---|
| `repo` | The repository (`Repo`) or an accessor of one; without one: "Initialize" and "Clone". |
| `onInit`, `onClone` | Make or clone the repository (the host owns the file system). |
| `vault` | Where tokens are kept (march/vault, unlocked). |
| `corsProxy` | CORS proxy for github.com's git endpoints (`GITHUB_PROXY`). |
| `githubClientId` | OAuth app for "Sign in with GitHub" (device flow). |
| `author` | `{ name, email }` of new commits. |
| `onOpenFile`, `onOpenDiff` | Open a file / a diff in the host's editor (else diffs open inline). |
| `onFilesChanged` | Called after a checkout, pull, merge, stash or discard changed files. |
| `views`, `view` | The sections shown (`changes`, `history`, `branches`, `stashes`) and the first one. |
| `historyLimit` | Commits loaded at first (200); "Load more" adds as many. |
| `motion` | Enter animations (default true). |
| `labels` | Own texts. |
| `height`, `class` | Size and classes of the root (`m-scm`). |
