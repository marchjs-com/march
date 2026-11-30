`createPullRequest` opens a pull request on GitHub: a request to merge the work on one branch (`head`) into another
(`base`). It completes the "branch, commit, push, ask for review" flow without leaving your app.

## When to use

- After `push` has sent a branch: **createPullRequest** to ask for it to be merged.
- Seeing which pull requests already exist: `listPullRequests`.
- Merging two branches in your local repository: `repo.merge(ref)`, which has nothing to do with GitHub.

## How it works

It sends `POST /repos/<owner>/<repo>/pulls` with the title, branch names, description and draft flag. The branch in
`head` must already exist on GitHub, so push it first; creating the pull request does not upload anything. For a
branch in a fork write `head` as `"user:branch"`. Nothing is merged: the request only appears for review. Failures are
`GitError`s: `"invalid"` (HTTP 422) for problems GitHub explains in its message, such as no commits between the two
branches or an already open pull request for that pair; `"notfound"` if the repository does not exist or the token cannot
see it; `"auth"` for a bad token or missing permission.

## Parameters

`o: GitHubOptions & { owner, repo, title, head, base, body?, draft? }`:

- `token`, `api?`, `fetch?`, `signal?`: as for `githubUser`.
- `owner: string`, `repo: string`: the target repository (from `parseGithubUrl`).
- `title: string`: the pull request title.
- `head: string`: the branch with the changes.
- `base: string`: the branch to merge into, usually the default branch.
- `body?: string`: the description (Markdown); default empty.
- `draft?: boolean`: open as a draft; default `false`.

## Returns

`Promise<GitHubPull>`: `{ number, title, state, draft, htmlUrl, head, base, user }`; `htmlUrl` is the page to show the user.

## Example

```ts
import { createPullRequest, push, parseGithubUrl, GITHUB_PROXY, vaultAuth } from "march/git";

const remote = parseGithubUrl((await repo.getConfig("remote.origin.url")) ?? "");
const branch = await repo.currentBranch();

if (remote && branch) {
  await push(repo, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault), setUpstream: true });
  const pr = await createPullRequest({ token, ...remote, title: "Fix the footer", head: branch, base: "main", draft: true });
  console.log("Review it at", pr.htmlUrl);
}
```

## Common mistakes

- Calling it before pushing: GitHub answers that the branch does not exist.
- Opening a pull request from the base branch itself, or from one with no new commits.
- Hard-coding `"main"` as `base` when the repository's default branch differs (`GitHubRepo.defaultBranch`).
