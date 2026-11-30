`_tr(value)` is a compiler output target for apps built with the compiler's `i18n` option. It looks up a shown text in
the active locale's messages. You write plain text in JSX; the build wraps it as `_tr("…")`. You do not call it. (For
text you build in code, use the `t` function: a tagged template or `t("key", vars)`.)

## What the i18n build changes

With `i18n` on, everything people read is passed through `_tr`: JSX text (`<h1>Welcome</h1>`), the text-like attributes
(`title`, `placeholder`, `aria-label` and similar), every `{expression}` child, and the messages of `toast`, `alert` and
`confirm`. Your source stays in one language; translations are keyed by that source text.

```tsx
// You write:
<button title="Save changes">Save</button>
// The build emits (roughly): title={_tr("Save changes")}, text _tr("Save")
```

Your data does not change: a label that is a string is still that string (`label === "Energetic"` still holds); only
what is drawn on screen is looked up.

## How it works

- A **string**: looked up in the active locale's dictionary (`messages("tr", { "Save": "Kaydet" })`); if the dictionary
  has no entry, the string is shown as written. A regional locale (`pt-BR`) falls back to its base (`pt`).
- A **function with no parameters** (a getter child such as a signal or `{count}`): wrapped so that its value is looked
  up each time it changes, and stays reactive.
- **Anything else** (numbers, nodes, a render function with parameters) is returned as it is.

It is reactive: it reads the `locale` signal, so `await setLocale("tr")` rewrites only these texts. Nothing is drawn
again and component state is kept.

## Parameters

- `v` — the shown value.

## Returns

The translated string, a reactive wrapper for a getter, or `v` itself.

## Example

```tsx
import { messages, setLocale } from "march";

messages("tr", { "Save": "Kaydet", "Welcome": "Hoş geldiniz" });

export function Toolbar() {
  // Compiled with i18n: "Welcome" and "Save" go through _tr and switch with the locale
  return <header><h1>Welcome</h1><button on:click={() => setLocale("tr")}>Save</button></header>;
}
```

## Common mistakes

- Putting dynamic text in the key: `{"Hello " + name}` is a different key for every name; use the `t` form with
  variables, or JSX text with `{name}` so the build can translate `Hello {0}`.
- Expecting `_tr` to translate data you compare against: it translates only what is drawn.
