`githubRepos` lists the repositories of the signed-in GitHub user, most recently pushed first. It feeds a "pick a
repository to open" list; each item carries the clone URL you pass straight to `clone`.

## When to use

- A repository picker after sign-in: **githubRepos**, then `clone(fs, repo.cloneUrl, …)` for the chosen one.
- Finding one repository by name when you know the owner: `parseGithubUrl` plus your own state; there is no search call here.
- Pull requests of a repository: `listPullRequests`.

## How it works

It requests `GET /user/repos?sort=pushed&per_page=<perPage>&page=<page>`. That returns repositories the token can
access: the user's own, ones they collaborate on, and organisation repositories, public and private depending on the
token's scope. Pages are 1-based and `perPage` defaults to 50 (GitHub's maximum is 100). There is no total count: to
load everything, ask for the next page until you get fewer than `perPage` items. Errors are `GitError`s: `"auth"` for a
bad token or rate limit, `"network"` for a connection problem.

## Parameters

`o: GitHubOptions & { page?, perPage? }`:

- `token`, `api?`, `fetch?`, `signal?`: as for `githubUser`.
- `page?: number`: which page, default 1.
- `perPage?: number`: items per page, default 50.

## Returns

`Promise<GitHubRepo[]>`. Each item is `{ name, fullName, private, cloneUrl, htmlUrl, defaultBranch, description,
updatedAt }`: `fullName` is `"owner/name"`, `cloneUrl` ends in `.git` and is what `clone` takes, `htmlUrl` is the page
in a browser, `description` is null when empty, `updatedAt` an ISO date string.

## Example

```ts
import { githubRepos, clone, vaultAuth, GITHUB_PROXY } from "march/git";

let $repos: GitHubRepo[] = [];

async function load(token: string) {
  $repos = await githubRepos({ token, perPage: 30 });   // newest push first
}

async function open(r: GitHubRepo) {
  // The vault already holds the same token, so clone does not ask again
  return clone(fs, r.cloneUrl, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault), branch: r.defaultBranch });
}
```

## Common mistakes

- Assuming one call returns everything. It returns one page.
- Sorting the list by name before showing it, and so losing the recently pushed order users expect.
- Passing `htmlUrl` to `clone`. Use `cloneUrl` (the `.git` URL).
