`draftJson(draft)` returns the draft as pretty-printed JSON (two-space indent). It is plain data in the editor's own
format, the "JSON" choice of the Export tab, and the safest way to store a theme in a file or a database because the
editor can read all of it back with `importTheme` or `normalizeDraft`.

## When to use

- Store, version or exchange a theme exactly as the editor sees it: **draftJson**.
- A single token for a URL: **encodeDraft**; a ready stylesheet: **draftCss**; code: **draftCode**.
- Saving in the browser needs no text at all: the editor's Save writes the draft object to storage.

## How it works

It is `JSON.stringify(draft, null, 2)`: nothing is added, removed or reordered. The draft is JSON-safe by design (strings,
numbers, booleans, arrays and plain objects). That is also why `bind:value` and storage can hold it without conversion.
Do not confuse it with a `ThemeDef` JSON (`defineTheme`'s format): `importTheme` accepts both, but they are different
shapes.

## Parameters

- `draft` — a `ThemeDraft`.

## Returns

The JSON text, a string.

## Example

```ts
import { draftJson, importTheme, presetCopy } from "march/components/composite/theme-editor";

const text = draftJson(presetCopy("indigo"));
localStorage.setItem("my-theme", text);

const back = importTheme(localStorage.getItem("my-theme") ?? "");
console.log(back?.id); // "my-indigo"
```

## Common mistakes

- Hand-editing the JSON and loading it with `JSON.parse`: values may be out of range or missing; use `normalizeDraft`.
- Feeding it a `ThemeDef` expecting the same output: `draftJson` takes a draft; convert a definition with `draftFromTheme` first.
