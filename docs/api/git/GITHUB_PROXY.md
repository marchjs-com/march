`GITHUB_PROXY` is the address of the CORS proxy that March runs for git: `"https://git.marchjs.com"`. A web page cannot
talk to github.com's git endpoints directly, because those answer without the CORS headers browsers require; the proxy
forwards git's own requests and adds them. Pass it as `corsProxy` and `clone`, `fetchRemote`, `pull`, `push` and
`listRemote` work against GitHub from a page.

## When to use

- Cloning, fetching or pushing a GitHub repository from a browser page: `corsProxy: GITHUB_PROXY`.
- Another git host that sends CORS headers itself (some self-hosted servers), or a Node / desktop runtime that has no CORS:
  leave `corsProxy` out.
- Your own proxy (for example inside a company network): pass your URL instead of this constant.
- GitHub's REST API (`githubUser`, `githubRepos`, `createPullRequest` …): not needed, api.github.com answers CORS itself.

## How it works

With `corsProxy: "https://proxy.example"`, a request for `https://github.com/owner/repo.git/info/refs` is sent to
`https://proxy.example/github.com/owner/repo.git/info/refs`: the proxy URL, then the original URL without its scheme.
The proxy only forwards git's smart-HTTP endpoints, not arbitrary traffic. Your credentials are sent in the
`Authorization` header of that request, so the proxy sees them in transit: use a proxy you trust, and a token with
the narrowest scope that does the job. The constant is a plain string; it does not make any request itself.

## Example

```ts
import { clone, GITHUB_PROXY, vaultAuth } from "march/git";
import { createVault } from "march/vault";
import { memoryFs } from "march/fs";

const fs = memoryFs();
const vault = createVault();

// In a page, GitHub's git endpoints go through the proxy
const repo = await clone(fs, "https://github.com/owner/repo.git", {
  corsProxy: GITHUB_PROXY,
  auth: vaultAuth(vault),
  author: { name: "Ada", email: "ada@example.com" },
});
```

## Common mistakes

- Using it for other hosts than GitHub and wondering why requests fail: the proxy is for GitHub's git endpoints.
- Putting a trailing path in it. Pass the origin only; a trailing `/` is removed for you.
- Sending a token to a proxy you do not control.
