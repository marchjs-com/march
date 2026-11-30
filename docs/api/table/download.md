`download(filename, content, type?)` saves text, or a `Blob`, to the person's device as a file, as if they had clicked a
download link. It builds a temporary object URL for the content, clicks an invisible link with the `download` attribute
and releases the URL right after. Nothing is sent over the network. `table.exportCSV()` and `table.exportJSON()` use it;
you call it to save anything else you have as text: a report, a config, a log.

## When to use

- Saving generated text or a `Blob` as a file from a click handler: **download**.
- Exporting a table: `table.exportCSV()` / `exportJSON()`, which already call this.
- A file that already lives on a server: a normal `<a href download>` link; no need for a Blob.
- Server-side or test code without a `document`: this needs a browser.

## Parameters

- `filename` - the suggested name, with extension (`"report.csv"`). The browser may let the person change it.
- `content` - a string or a `Blob`.
- `type` - the MIME type (default `"text/plain;charset=utf-8"`). Use `"text/csv;charset=utf-8"`, `"application/json"`, and
  so on, so the file is recognised.

## Returns

The object URL string it created. It is revoked on the next tick, so it is only useful for logging or tests, not for
linking.

## Example

```tsx
import { download, toCSV } from "march/table";
import { Button } from "march/ui";

const columns = [{ key: "name" }, { key: "score" }];
let $rows = [{ name: "Ada", score: 10 }];

export default () => (
  <Button on:click={() => {
    // a BOM at the start makes Excel read the file as UTF-8
    const csv = toCSV($rows, columns, { bom: true });
    download("scores.csv", csv, "text/csv;charset=utf-8");
  }}>
    Download CSV
  </Button>
);
```

## Common mistakes

- Calling it outside a user action: some browsers block downloads that are not started by a click or key press.
- Forgetting the extension in `filename`: the file is saved without a type.
- Keeping the returned URL to use later: it is already revoked.
