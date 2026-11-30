`pickFolder(options?)` opens the browser's own "choose a folder" dialog and resolves with the folder the user picked, as
a `DirHandle`. Wrap the handle in `localFs` to read and write the folder. It is the entry point for working on real
files from a web page.

## When to use

- An "Open folder" action in an editor or IDE.
- Letting the user choose where an export goes.
- Not for files that live in the browser (`idbFs`, `opfsFs`) and not for a single file (use an `<input type="file">`).

## How it works

It calls the browser's `showDirectoryPicker` with `mode: "readwrite"` unless you ask for `"read"`. The browser requires
a **user gesture**, so call it directly from a click or key handler, not from a timer or after a long `await`. The user
chooses the folder and approves access; sensitive locations (the home folder, system folders) are refused by the
browser. If the user cancels, the promise rejects with a `DOMException` named `AbortError`: catch it and do nothing. If
the browser lacks the API it rejects with `FsError` `EACCES`; check `canPickFolder()` first.

The handle can be stored with `rememberFolder`, so next visit the user does not have to pick it again (the browser asks
only for permission, see `folderPermission`).

## Parameters

- `options.id` — a string (letters, digits, `_`, `-`; up to 32 characters) that makes the browser remember where this picker
  was last opened, per `id`.
- `options.mode` — `"readwrite"` (default) to edit, or `"read"` for a read-only folder.
- `options.startIn` — where the dialog starts: a `DirHandle` or a well-known name like `"documents"`, `"desktop"`,
  `"downloads"`.

Returns `Promise<DirHandle>`.

## Example

```tsx
import { pickFolder, localFs, canPickFolder, rememberFolder, readText } from "march/fs";
import { Button } from "march/ui";

function OpenFolder() {
  let $name = "";
  const open = async () => {
    try {
      const handle = await pickFolder({ id: "my-ide", startIn: "documents" });
      await rememberFolder("last", handle);
      const fs = localFs(handle);
      $name = handle.name;
      console.log(await readText(fs, "/package.json"));
    } catch (e) {
      if ((e as Error).name !== "AbortError") throw e; // cancel is not an error
    }
  };
  return (
    <div>
      <Button disabled={!canPickFolder()} on:click={open}>Open folder</Button>
      <p>{$name}</p>
    </div>
  );
}
```

## Common mistakes

- Calling it without a click: the browser rejects it for missing user activation.
- Showing cancel as an error.
- Picking a folder of sensitive system files: the browser may refuse.
