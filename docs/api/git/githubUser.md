`githubUser` asks GitHub who a token belongs to and returns the account's login, display name and avatar. It is the
cheapest way to check that a token a user pasted actually works, and to show "signed in as …" next to it.

## When to use

- Validating a token before you save it (`saveToken`) and showing the account: **githubUser**.
- Listing the account's repositories: `githubRepos`. Creating one: `createGithubRepo`.
- Signing in without a pasted token: `githubDeviceFlow`, then call `githubUser` with the token it returns.

## How it works

It sends `GET /user` to `https://api.github.com` (or your `api` base for GitHub Enterprise) with
`Authorization: Bearer <token>`. api.github.com answers CORS itself, so no proxy is needed, unlike git's own endpoints. The token is
only ever put in that header: never in a URL, a log or storage. Failures are thrown as `GitError`: code `"auth"` when GitHub
rejects the token (401) or refuses the request (403, 429 rate limit; the message is GitHub's own), `"network"` when
GitHub cannot be reached.

## Parameters

`o: GitHubOptions`:

- `token: string`: a personal access token or an OAuth token.
- `api?: string`: the API base, default `"https://api.github.com"`; for Enterprise `"https://ghe.example/api/v3"`.
- `fetch?: typeof fetch`: your own fetch (tests, a different transport).
- `signal?: AbortSignal`: cancels the request.

## Returns

`Promise<{ login: string; name: string | null; avatarUrl: string }>`: the user name (`login`), the display name (null
when the account has none) and the picture URL.

## Example

```ts
import { githubUser, saveToken, GitError } from "march/git";

async function connect(token: string) {
  try {
    const me = await githubUser({ token });
    await saveToken(vault, "github.com", { token, login: me.login });
    return me;   // { login: "ada", name: "Ada Lovelace", avatarUrl: "https://…" }
  } catch (e) {
    if (e instanceof GitError && e.code === "auth") return undefined;   // wrong or expired token
    throw e;
  }
}
```

## Common mistakes

- Treating code `"auth"` as always "bad token": a 403 can also be a rate limit or an organisation policy; show `e.message`.
- Calling it on every render. Call it when a token is entered or an app starts, and keep the result.
- Using `name` as an identifier: it can be null and can change; use `login`.
