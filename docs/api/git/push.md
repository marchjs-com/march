`push` sends your commits to a remote repository: it uploads the objects the remote lacks and moves the remote branch
to your branch's tip. It is `git push`. After a push the remote-tracking branch (`origin/main`) is updated, so
`repo.branches()` shows you as no longer ahead.

## When to use

- A "Push" / "Publish" button: **push**. For a new branch pass `setUpstream: true`.
- Getting remote changes first: `pull`. The usual order after a rejection.
- Opening a pull request after pushing a branch: `createPullRequest`.

## How it works

1. It picks the branch (`o.branch` or the current one), the remote (`o.remote`, else the branch's configured remote,
   else `"origin"`) and the remote branch name (`o.remoteBranch`, else the branch's upstream, else the same name). Without a
   branch it throws `"state"`; without a configured remote `"notfound"`.
2. It asks the remote what it has (`listRemote` with `git-receive-pack`). Unless `force`, it refuses with
   `GitError` `"rejected"` (data `{ ref }`) when the remote branch has commits you do not have: pull first.
3. It builds a pack of only the objects the remote misses and sends it with the update commands. With
   `delete: true` it removes the remote branch instead. `tags: ["v1"]` also pushes those tags.
4. It reads the server's per-ref report; if any ref was refused, or the pack could not be unpacked, it throws
   `"rejected"` with the reasons joined in the message (hooks or protected branches show up here).
5. On success it records `refs/remotes/<remote>/<branch>` and, with `setUpstream`, remembers the remote for later `pull`.

If there is nothing to send it returns `{ ok: true, refs: [] }` at once.

## Parameters

`repo: Repo`, and `o`:

- `branch?`, `remote?`, `remoteBranch?`: what to send and where, as above.
- `force?: boolean`: overwrite the remote branch even when it diverged (can destroy others' commits).
- `setUpstream?: boolean`: make this remote branch the branch's upstream.
- `delete?: boolean`: delete the remote branch. `tags?: string[]`: tag names to send.
- `auth`, `corsProxy`, `http`, `onProgress`, `onMessage`, `signal`: as in `clone`; phases `connecting`, `sending`, `done`.

## Returns

`Promise<PushResult>`: `{ ok, refs: [{ ref, ok, reason? }] }`, one entry per updated ref. A refused push does not
return `ok: false`: it throws (`GitError` `"rejected"`, with the result in `data`), so a returned result is a success.

## Example

```ts
import { push, GITHUB_PROXY, vaultAuth, GitError } from "march/git";

try {
  await push(repo, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault, askForToken), setUpstream: true });
  toast("Pushed");
} catch (e) {
  if (e instanceof GitError && e.code === "rejected") toast("The remote has new commits: pull first");
  else throw e;
}
```

## Common mistakes

- Using `force` to get past a rejection: pull and merge instead, unless overwriting is the intent.
- Pushing before committing: only commits travel, not working-folder changes.
- Expecting `result.ok === false` to be returned; catch the `"rejected"` error.
