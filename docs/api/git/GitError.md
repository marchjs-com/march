`GitError` is the error every `march/git` operation throws when something git-specific goes wrong: a merge stopped on
conflicts, a push the server refused, a missing sign-in, a repository that is not there. It extends `Error` and adds a
`code` you can switch on, so your UI can react (open the conflict view, ask for a token) instead of printing a message.

## When to use

Catch it around any call to `Repo` methods, `clone`, `fetchRemote`, `pull`, `push`, `listRemote` and the GitHub
helpers. Decide with `err.code`, never by parsing `err.message` (the wording is for humans and may change).
Errors that are not about git (a closed browser tab, a quota error from the file system) are thrown as they are, and
`inflate` throws plain `Error`s for corrupt data, so check `instanceof GitError` first.

## How it works

`new GitError(code, message, data?)` sets `name` to `"GitError"`, `code`, and an optional `data` payload whose meaning
depends on the code. The codes:

- `"notfound"`: a repository, ref, remote, path or object does not exist (`data` is empty).
- `"type"`: an object had a different type than the operation expected.
- `"conflict"`: staged conflicts block a commit; `data` is the list of conflicted paths.
- `"dirty"`: local changes would be overwritten by a checkout, merge or stash apply; `data` is usually the list of
  blocking paths. Commit, stash or pass `force` where an option exists.
- `"exists"`: a repository (or branch, tag) already exists.
- `"auth"`: the remote or GitHub refused the credentials, or none were given (`auth` callback returned nothing).
- `"network"`: the remote could not be reached or answered something unexpected.
- `"rejected"`: a push was refused: the remote has commits you lack (`data: { ref }`) or a hook refused it.
- `"nothing"`: nothing to commit.
- `"state"`: the operation does not fit the repository's state (detached HEAD where a branch is needed, no operation to
  continue).
- `"invalid"`: bad arguments: empty commit message, no author set, unsupported server feature.

## Example

```ts
import { GitError, push } from "march/git";

try {
  await push(repo, { auth });
} catch (e) {
  if (!(e instanceof GitError)) throw e;
  switch (e.code) {
    case "rejected": toast("The remote has newer commits: pull first."); break;
    case "auth": openSignIn(); break;
    case "network": toast("You seem to be offline."); break;
    default: toast(e.message);
  }
}
```

## Common mistakes

- Matching on `e.message` text. Use `e.code`.
- Forgetting `"dirty"` and `"conflict"` carry paths in `data`: show them so the user knows which files block the action.
- Catching everything and swallowing it: an `AbortError` from your own `signal` is not a `GitError` and should not be reported as a git failure.
