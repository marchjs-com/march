`listPullRequests` returns the pull requests of a GitHub repository: open ones by default, or closed, or all. It feeds
a review list inside your app, or a check such as "does this branch already have a pull request?" before you open another.

## When to use

- A pull request panel: **listPullRequests**, with the `htmlUrl` of each item as a link.
- Opening one: `createPullRequest`.
- Local branch information (ahead / behind): that is `repo.branches()`, not GitHub.

## How it works

It sends `GET /repos/<owner>/<repo>/pulls?state=<state>&per_page=50`, which returns the **first 50** pull requests, newest
first by GitHub's default ordering; there is no paging option, so a very busy repository is cut off at 50. Each raw
result is reduced to the small `GitHubPull` shape. Errors are `GitError`s: `"notfound"` when the repository does not
exist or the token cannot see it (GitHub answers 404 for private repositories you may not read), `"auth"` for a bad token or
a rate limit, `"network"` for a connection problem.

## Parameters

`o: GitHubOptions & { owner, repo, state? }`:

- `token`, `api?`, `fetch?`, `signal?`: as for `githubUser`.
- `owner: string`, `repo: string`: the repository.
- `state?: "open" | "closed" | "all"`: default `"open"`. A merged pull request counts as `"closed"`.

## Returns

`Promise<GitHubPull[]>`. Each item: `{ number, title, state, draft, htmlUrl, head, base, user }`: `head` and `base` are
branch names, `user` is the author's login, `draft` is always a boolean (false when GitHub omits it).

## Example

```ts
import { listPullRequests, parseGithubUrl } from "march/git";

// Does the current branch already have an open pull request?
async function existingFor(branch: string) {
  const target = parseGithubUrl((await repo.getConfig("remote.origin.url")) ?? "");
  if (!target) return undefined;
  const open = await listPullRequests({ token, ...target, state: "open" });
  return open.find((p) => p.head === branch);   // undefined: safe to open a new one
}
```

## Common mistakes

- Expecting all pull requests of a big repository: only the first 50 come back.
- Reading `state: "closed"` as "not merged": merged ones are closed too, and this shape has no merged flag.
- Comparing `head` for pull requests from forks: it holds only the branch name, not the fork owner.
