`canPickFolder()` returns `true` when this browser can open a folder from the user's disk with `pickFolder()`. Use it to
show or hide an "Open folder" button instead of letting the click fail.

## When to use

- Deciding whether to offer disk folders at all, or to fall back to `idbFs` / `opfsFs` / a zip upload.
- Before calling `pickFolder`, which rejects when the feature is missing.

## How it works

It only checks that `showDirectoryPicker` exists on `globalThis`, the entry point of the File System Access API. That
is available in Chromium-based desktop browsers (Chrome, Edge, Opera) and not in Firefox or Safari. The check is cheap
and synchronous; it does not ask for permission and does not tell you whether the user will accept: a `true` result
still needs a click and the user's approval. In a non-secure context (plain `http`) the API is absent, so the result is
`false` there as well. Returns `boolean`.

## Example

```tsx
import { canPickFolder, pickFolder, localFs, idbFs } from "march/fs";
import { Button } from "march/ui";

function OpenProject(props: { onOpen: (fs: ReturnType<typeof localFs>) => void }) {
  return (
    <>
      {/* only browsers that can open folders get the button */}
      {canPickFolder() ? (
        <Button on:click={async () => props.onOpen(localFs(await pickFolder()))}>Open folder</Button>
      ) : (
        <p>This browser cannot open folders. Your project is kept in the browser instead.</p>
      )}
    </>
  );
}
```

## Common mistakes

- Treating `true` as permission: the picker still asks the user, and they can cancel.
- Calling it on the server (SSR): `globalThis` there has no `showDirectoryPicker`, so it returns `false`.
