`githubDeviceFlow` signs a user in to GitHub without them ever pasting a token. You start it, show the user a short
code, they type that code on github.com/login/device in their own browser tab, approve, and your app receives a token.
It is the sign-in meant for apps with no server of their own to hold an OAuth client secret.

## When to use

- A "Sign in with GitHub" button in a client-only app: **githubDeviceFlow**.
- The user already has a personal access token: they can paste it; validate with `githubUser`.
- Server-side OAuth with redirects: out of scope here.

You need an OAuth app registered on GitHub with **Device Flow enabled**; its public `clientId` goes in. No secret is used.

## How it works

Calling it starts the flow (a request to `/login/device/code`) and resolves with an object you use in two steps:

1. Show `userCode` and `verificationUri` (github.com/login/device) to the user, who opens it and types the code.
2. Call `poll()`. It waits `interval` seconds (GitHub's value, default 5), asks `/login/oauth/access_token`, and repeats
   until the user approves (it resolves with the token), asks to slow down (it waits 5 s longer), or the code expires
   after `expiresIn` seconds. It rejects with a `GitError` of code `"auth"` when the user denies, the code expires, GitHub
   returns another error, or `signal` aborts ("Sign-in cancelled", checked after each wait).

github.com's login endpoints have no CORS, so in a page pass `corsProxy: GITHUB_PROXY`; requests then go to
`<proxy>/github.com/login/…`. The token is returned to you only: store it with `saveToken`.

## Parameters

`o`:

- `clientId: string`: the OAuth app's client id.
- `scope?: string`: default `"repo"` (read and write private repositories). Ask for the least you need.
- `corsProxy?: string`: needed in a browser page.
- `fetch?`, `signal?`: custom fetch; abort the whole sign-in.

## Returns

`Promise<{ userCode, verificationUri, expiresIn, poll }>`: `userCode` (string) to show, `verificationUri` (string) to open,
`expiresIn` (seconds), and `poll(): Promise<string>` that resolves with the access token.

## Example

```ts
import { githubDeviceFlow, githubUser, saveToken, GITHUB_PROXY } from "march/git";

const flow = await githubDeviceFlow({ clientId: "Iv1.abc123", corsProxy: GITHUB_PROXY });

// Tell the user what to do, then wait for them
showDialog(`Open ${flow.verificationUri} and enter ${flow.userCode}`);
const token = await flow.poll();

const me = await githubUser({ token });
await saveToken(vault, "github.com", { token, login: me.login });
```

## Common mistakes

- Forgetting to enable Device Flow in the OAuth app settings: the start fails with an `"auth"` error.
- Not passing `corsProxy` in a page: the browser blocks the request.
- Calling `poll()` twice or leaving it running after the dialog closes; pass an `AbortSignal` and abort it.
