`accepts(file, accept)` answers one question: does this file match an `accept` list written like the HTML
`<input type="file" accept="...">` attribute? It returns `true` or `false`. `dropzone()` and the file components use it
to decide which dropped or chosen files to take and which to reject, and you can call it yourself wherever you check files.

## When to use

- You validate files yourself (a custom drop target, a paste handler, an upload queue) and want the same rule as
  `<input accept>`: **accepts**.
- You wire up a drop area: use `dropzone(el, { accept, onFiles, onReject })`, which already calls `accepts` per file.
- You need to check size or content: `accepts` looks only at the file's `name` and `type`, never at its bytes or size.

## Parameters

- `file`: anything with an optional `name` and `type`: a `File`, or a plain `{ name, type }` object.
- `accept`: a comma-separated list. Each item can be:
  - an extension starting with a dot, `".pdf"`: matches when the file name ends with it;
  - a wildcard type, `"image/*"`: matches when the file's MIME type starts with `image/`;
  - an exact MIME type, `"text/csv"`: matches when the type is equal.

  Items are trimmed and compared case-insensitively. A `null`, `undefined`, empty or blank list accepts every file.

## Returns

`true` when the list is empty or at least one item matches; otherwise `false`. A file matching any one item is enough
(the list is an OR, not an AND).

## Example

```ts
import { accepts } from "march/ui";

accepts({ name: "photo.JPG", type: "image/jpeg" }, "image/*");          // true
accepts({ name: "report.pdf", type: "application/pdf" }, ".pdf,.docx"); // true
accepts({ name: "data.csv", type: "" }, "text/csv");                    // false: no type to compare
accepts({ name: "data.csv", type: "" }, "text/csv,.csv");               // true: the extension catches it
accepts({ name: "any.bin" }, "");                                       // true: empty list takes all

// Filter a FileList coming from a paste event
const images = [...(e.clipboardData?.files ?? [])].filter((f) => accepts(f, "image/*"));
```

## Common mistakes

- Relying only on a MIME type for formats the operating system does not label. Browsers often leave `file.type` empty
  for `.csv`, `.md` or unknown extensions; list the extension too (`"text/csv,.csv"`).
- Treating it as security. The name and type come from the client and can be faked; check on the server as well.
- Writing a list with a wildcard extension such as `"*.pdf"`: use `".pdf"`.
