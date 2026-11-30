`folderPermission(handle, mode?, request?)` checks, and optionally asks for, the permission to use a folder handle you
kept from an earlier visit. The browser forgets a granted permission between sessions, so a remembered folder must be
checked before `localFs` can use it again.

## When to use

- Re-opening a folder from `recallFolder`: ask for permission with a click on "Continue where you left off".
- Showing the right UI: `"granted"` open directly, `"prompt"` show a button, `"denied"` ask the user to pick again.
- Right after `pickFolder` you do not need it: the picked folder is already allowed.

## How it works

It calls the handle's `queryPermission({ mode })`. If the browser has no such method (older ones) it assumes
`"granted"`. When the answer is `"prompt"` and `request` is `true`, it calls `requestPermission({ mode })`, which shows the
browser's prompt, and returns that answer (or `"denied"` when it cannot ask). In all other cases it returns the query
result without asking. The request needs a **user gesture**, so use `request: true` only from a click handler, after
your own explanation of why you need the folder (a "pre-prompt"): a prompt out of nowhere gets denied.

## Parameters

- `handle` — a `DirHandle`, usually from `recallFolder`.
- `mode` — `"readwrite"` (default) or `"read"`.
- `request` — `true` to show the browser's prompt when the state is `"prompt"`. Default `false`: only look.

Returns `Promise<PermissionState>`: `"granted"`, `"prompt"` or `"denied"`.

## Example

```ts
import { recallFolder, folderPermission, localFs, pickFolder } from "march/fs";

// on load: only look, never prompt
const saved = await recallFolder("last-project");
const state = saved ? await folderPermission(saved) : "denied";
// "granted": open at once; "prompt": show a "Reopen project" button; otherwise: show "Open folder"

// in the click handler of the "Reopen project" button: now it may ask
async function reopen() {
  const handle = saved!;
  if ((await folderPermission(handle, "readwrite", true)) === "granted") return localFs(handle);
  return localFs(await pickFolder()); // the user declined: choose again
}
```

## Common mistakes

- Using `request: true` on page load: without a gesture the browser refuses or the user denies.
- Treating `"prompt"` as a failure: it only means "ask first".
- Passing a different `mode` than the one you will use: `"read"` permission does not allow writing.
