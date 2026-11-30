`importTheme(text)` turns whatever a person pastes into a `ThemeDraft`, or `null` when it is not a theme. It is the
engine of the editor's Import box, and you can use it for your own "paste a theme" field, a file drop or a settings
import.

## When to use

- Text of unknown form (JSON, CSS, link or code): **importTheme**.
- You know it is a link: `sharedDraft`; a code: `decodeDraft`; an object already parsed: `normalizeDraft`.

## How it works

The text is trimmed, then tried in this order:

1. **ThemeEditor CSS**: it contains the `m-theme-editor <code>` marker (see `draftCss`), so the exact draft is decoded.
2. **JSON** (starts with `{`): if it looks like a `ThemeDef` (has `light`, a string `font` and a numeric `radius`) it
   goes through `defineTheme` and `draftFromTheme` (an invalid definition gives `null`); otherwise it is read as a draft
   with `normalizeDraft`. Broken JSON gives `null`.
3. **A share link** (contains `?theme=`, `#theme=` or `&theme=`): `sharedDraft`.
4. **A bare code** (letters, digits, `-`, `_`; any length): `decodeDraft`.
5. **Any other CSS** (text that is not a bare code), such as `themeCss` output of another tool: the colors of the first rule block become the light
   mode, those of the last block the dark mode, plus fonts and radius. Only the variables it knows (`--m-bg`,
   `--m-surface`, `--m-primary` …, `cat-1…8`, `brand-*`) are read; the draft is named "Imported" with id `imported`.
   CSS without any of them gives `null`.

## Parameters

- `text` — the pasted string.

## Returns

A `ThemeDraft` or `null`. It never throws.

## Example

```tsx
import { importTheme, applyDraft } from "march/components/composite/theme-editor";
import { Textarea, Button } from "march/ui";

export function Paste() {
  let $text = "";
  let $bad = false;
  const go = () => {
    const d = importTheme($text);
    $bad = !d;
    if (d) applyDraft(d);
  };
  return (
    <>
      <Textarea bind:value={$text} placeholder="Paste JSON, CSS or a share link" />
      <Button on:click={go}>Import</Button>
      {$bad && <p role="alert">Not a theme.</p>}
    </>
  );
}
```

## Common mistakes

- Expecting every setting from foreign CSS: only colors, fonts and radius come back (spacing, motion and style are defaults).
- Pasting a code with spaces or line breaks inside it: only an unbroken run of letters, digits, `-` and `_` is read as a
  share code; anything else is tried as CSS and gives `null`. Trim and join the code first.
