`parseGithubUrl` takes the text a user pastes to name a GitHub repository and returns its owner and repository name, or
`undefined` when the text is not a GitHub repository. It accepts the forms people actually paste, so one input box can
take any of them.

## When to use

- A "Clone from GitHub" box or an "Open repository" command that must understand what was typed: **parseGithubUrl**.
- Calling `createPullRequest` or `listPullRequests`, which need `owner` and `repo` separately: split the repository's
  remote URL with it.
- Getting the host of any URL for token storage: **hostOf**.

## How it works

One regular expression, case-sensitive on the host, trims the text first and accepts:

- `https://github.com/owner/repo`, with or without `.git` and a trailing `/`; `http://` too; embedded credentials
  (`https://token@github.com/…`) are skipped.
- `git@github.com:owner/repo.git` (the SSH form).
- `owner/repo`, the short form.

Owner and repository may contain letters, digits, `_`, `.` and `-`. A `.git` suffix is removed from the name. Anything
else returns `undefined`: another host (`gitlab.com/…`), a deeper path (`github.com/owner/repo/tree/main`, which does
not match), or an empty string. It does not check that the repository exists.

## Parameters

- `url: string`: the pasted text.

## Returns

`{ owner: string; repo: string } | undefined`.

## Example

```ts
import { parseGithubUrl, listPullRequests } from "march/git";

parseGithubUrl("https://github.com/tlghn/march.git");   // { owner: "tlghn", repo: "march" }
parseGithubUrl("git@github.com:tlghn/march.git");       // { owner: "tlghn", repo: "march" }
parseGithubUrl("tlghn/march");                          // { owner: "tlghn", repo: "march" }
parseGithubUrl("https://gitlab.com/a/b");               // undefined

const target = parseGithubUrl(await repo.getConfig("remote.origin.url") ?? "");
if (target) await listPullRequests({ token, ...target });
```

## Common mistakes

- Treating a match as proof the repository exists or is reachable; only the text was checked.
- Feeding it a page URL with `/tree/main/...` or `/pull/12`. Those do not match; strip to `owner/repo` first.
- Using it for GitHub Enterprise hosts: only `github.com` is recognised (the short `owner/repo` form is host-less).
