`_trt(root)` is compiler output for apps built with `march build`'s `i18n` option. It keeps the fixed texts of a cloned
template in the active locale. You never call it yourself: the build writes the call.

## Why it exists

In an i18n build, everything people read follows the active language, with the source text as the key (see `_tr`).
Each text could become a `_tr("…")` call, but that turns every fixed text of a page into code: a heading, a paragraph
and a button label grow from a few bytes of template data into a live binding each. On a large page that is kilobytes
more script.

`march build` (with `i18n` on) does it differently. A native element's fixed texts and its fixed text attributes stay
in the element's template, exactly as in a build without i18n. The clone is then handed to `_trt`:

```tsx
// You write:
<section title="Ayarlar"><h2>Başlık</h2><button>Tamam</button></section>
// The build emits (roughly): a template with those texts, and _$t1(_trt)
```

So a page carries each text once, as data, and pays one call per template instead of code per text.

## How it works

1. When a clone is made, `_trt` walks it once, before anything is inserted into it. It records:
   - every text node that has a letter;
   - every `title`, `placeholder`, `alt`, `aria-label`, `aria-description` and `label` attribute.
   The trimmed text is the key. The spaces at the ends are kept apart, so `" Merhaba "` stays joined to its
   neighbours.
2. One effect per clone shows each recorded text in the active locale: `_tr(key)`, with its spaces put back. It
   writes a node or an attribute only when the value changes. In the language the page is written in, that means
   nothing is written.
3. `setLocale("en")` re-runs those effects, and only the texts change. Nothing is drawn again, and focus, input values
   and component state stay.

Texts that hold live values (`Send ({count})`) keep their own path (`_trf`): their value is placed where the
translation puts it. Components' text props (`<Button label="Kaydet">`) go through `_tr`.

## Parameters

- `root` — the template clone (an element with its subtree).

## Returns

Nothing. An effect is created only when the clone has a text to translate. It belongs to the component that made the
clone and is disposed with it.

## Example

```ts
// march.config.js: every text the app's own files show follows the chosen language
export default { i18n: { exclude: ["src/bench/"] } };
// a translation pack, keyed by the source text:
messages("en", { "Başlık": "Heading", "Tamam": "OK", "Ayarlar": "Settings" });
await setLocale("en"); // the heading, the button and the section's title change in place
```
