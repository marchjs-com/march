`parseJson(text)` parses a JSON string like `JSON.parse`, but never throws: it returns an object that is either
`{ value }` or `{ error, line, column }`. The error message is cleaned up and the position of the mistake is given as a
line and column number, so you can show "line 3, column 5" to a person instead of a browser-specific exception text.
JsonEditor uses it for its live error message.

## When to use

- You validate JSON a person typed or pasted (a config box, an import dialog) and want a friendly, located message.
- You want a result object instead of try / catch.
- You only need the value and the text is trusted (a response from your own API): use `JSON.parse` or `response.json()`.
- You need a field with all of this built in: use **JsonEditor**.

## How it works

It calls `JSON.parse(text)`. On success it returns `{ value }`, where `value` may be any JSON value, including `null`,
`false` or `0`; check for `error` (or `"value" in result`), not for a truthy value. On failure it reads the exception message,
which differs between browsers, and works out the position:

- If the message has "line N column M" (some browsers), those numbers are used.
- Otherwise, if it has "position P", the line and column are computed from the text before that offset (the line is the
  number of newlines before it plus one, the column the characters since the last newline plus one).
- If the browser gives no position, the error is placed at the end of the text.

The returned `error` is the message with the engine's own noise removed ("JSON.parse: " at the start, "in JSON at position
N" and "(line N column M)" at the end), so the text reads the same everywhere. The function is pure and synchronous.
Empty or whitespace-only text is not valid JSON, so it returns an error; JsonEditor treats empty text as `null` before it
gets here.

## Parameters

- `text` - the JSON text.

## Returns

`{ value }` on success; `{ error, line, column }` on failure (line and column are numbers, 1-based; `null` is part of
the type for the unknown case).

## Example

```ts
import { parseJson } from "march/ui";

const result = parseJson('{\n  "name": "March",\n  "tags": [1, 2,]\n}');

if ("error" in result) {
  // e.g. "Unexpected token ] ... at line 3, column 18"
  console.log(`Line ${result.line}, column ${result.column}: ${result.error}`);
} else {
  console.log(result.value);
}
```

## Common mistakes

- Testing `if (result.value)`: a valid `false`, `0`, `""` or `null` would look like a failure. Test `error`.
- Showing `error` with a line number you computed yourself: use the returned `line` and `column`, which are already
  corrected for each browser's format.
- Using it for JSON5 or comments: only strict JSON passes.
