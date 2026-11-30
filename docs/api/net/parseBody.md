`parseBody(text, type)` turns the text of a response into the `data` you receive from `net`. It is deliberately forgiving:
an empty body is `null`, JSON that cannot be parsed is returned as text instead of throwing, and a `"none"` type drops the
body. `HttpTransport` and `SseTransport` use it; you need it only when writing your own transport.

## Parameters and returns

- `text` — the raw body text.
- `type` — the request's `responseType`:
  - `"none"` returns `null`, whatever the text is.
  - `"text"` returns the text unchanged.
  - anything else (`"json"`, the default) tries `JSON.parse`. An empty string gives `null`. If parsing fails the original
    text is returned.
- Returns `unknown`. (`"blob"` is handled by the transport before this function; it never reaches it.)

Note on errors: for a failed response (`ok` false) `HttpTransport` always parses as `"json"`, so an error page or JSON
error body becomes an object (or text) in `AppError.context.body`.

## Example

```ts
import { parseBody } from "march/net";

parseBody('{"id":7}', "json");        // { id: 7 }
parseBody("", "json");                 // null  (e.g. 204 No Content)
parseBody("<html>Oops</html>", "json");// "<html>Oops</html>"  (not JSON: stays text)
parseBody('{"id":7}', "text");         // '{"id":7}'
parseBody('{"id":7}', "none");         // null

// In a custom transport
export async function readOnce(r: Response, type: "json" | "text" | "none") {
  return parseBody(await r.text(), type);
}
```

## Common mistakes

- Assuming a JSON response always gives an object: check the type, since a bad server may send HTML and you get a string.
- Expecting `parseBody` to throw on invalid JSON: it never throws.
- Passing `"blob"`: it is treated like `"json"` here; read blobs with `r.blob()` before calling it.
