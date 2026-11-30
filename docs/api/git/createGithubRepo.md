`createGithubRepo` creates a new, empty repository on GitHub, for the signed-in user or for an organisation. It is the
step that turns a local project into one that can be pushed: create the repository, add it as `origin`, push.

## When to use

- "Publish to GitHub" for a project that only exists locally: **createGithubRepo**, then `repo.addRemote("origin", cloneUrl)`
  and `push(repo, { setUpstream: true, … })`.
- Working on a repository that already exists: `githubRepos` to find it, `clone` to get it.
- A copy of someone else's repository (fork): not provided here.

## How it works

It sends `POST /user/repos`, or `POST /orgs/<org>/repos` when `org` is given, with the name, description and visibility.
The repository is created **empty** (`auto_init: false`: no README, no licence, no `.gitignore`), so the first push is
not rejected for diverging history. It defaults to **private**: pass `private: false` to make it public. GitHub's
rejections come back as `GitError`: code `"invalid"` (HTTP 422) when the name is taken or malformed (the message is
GitHub's reason, for example "name already exists on this account"), `"auth"` when the token lacks permission (it needs
the `repo` scope, or the fine-grained "Administration" permission; creating in an organisation also needs the
organisation's consent), `"notfound"` for an unknown `org`.

## Parameters

`o: GitHubOptions & { name, description?, private?, org? }`:

- `token`, `api?`, `fetch?`, `signal?`: as for `githubUser`.
- `name: string`: the repository name.
- `description?: string`: shown on GitHub; default empty.
- `private?: boolean`: default `true`.
- `org?: string`: create under this organisation instead of the user.

## Returns

`Promise<GitHubRepo>`: the new repository; use its `cloneUrl` as the remote.

## Example

```ts
import { createGithubRepo, push, GITHUB_PROXY, vaultAuth } from "march/git";

const created = await createGithubRepo({ token, name: "my-site", description: "Made with March", private: true });

await repo.addRemote("origin", created.cloneUrl);
await push(repo, { corsProxy: GITHUB_PROXY, auth: vaultAuth(vault), setUpstream: true });
console.log("Published:", created.htmlUrl);
```

## Common mistakes

- Expecting a README. The repository is empty on purpose; push your own first commit.
- Forgetting `private` defaults to true: users expecting a public site get a private repository.
- Pushing before at least one commit exists: there is nothing to send.
