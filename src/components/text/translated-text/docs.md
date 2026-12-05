# TranslatedText

Text shown in the reader's language with a "Show original" switch, as comments, reviews and posts do. The translation
is given (`text`) or comes from your hook (`translate`): March sends nothing anywhere by default. While it loads a
skeleton keeps the place; a failure keeps the original with a retry. Each version carries its own `lang` and
direction; the line under it says where it came from ("Translated from Turkish").

```tsx
import { TranslatedText } from "march/text";

<TranslatedText original="Harika bir ürün, kargo da hızlıydı." text="Great product, fast shipping too." from="tr" to="en" />

// your own service: called again for a new text, target language or a retry; the signal aborts an old request
const translate = (text, from, to, { signal }) => fetch("/api/translate", { method: "POST", body: JSON.stringify({ text, from, to }), signal }).then((r) => r.json()).then((r) => r.text);
<TranslatedText original={review.body} from={review.lang} translate={translate} source="Makine çevirisi" />
```

`languageName(code, inLang)` gives a language's name in another language ("tr", "en" → "Turkish").

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `original` | `string` / accessor | | the original text |
| `text` | `string` / accessor | | the translation, when you have it |
| `from` | language code | | the original's language |
| `to` | language code | the app's locale | the translation's language |
| `translate` | `(original, from, to, { signal }) => Promise<string>` | | makes the translation |
| `showOriginal` / `bind:showOriginal` | `boolean` / accessor | `false` | which version shows |
| `onShowOriginalChange` | `(showOriginal) => void` | | |
| `source` | `string` | | after the line: "Machine translation" |
| `bar` | `below` · `above` · `false` | `below` | the line with the switch |
| `as` | `p` · `div` · `span` · `blockquote` | `p` | the text's element |
| `labels` | `{ from, original, showOriginal, showTranslation, loading, failed, retry }` | translated | every text (`from` / `original` may be `(language) => text`) |
| `swap` | `(el, { toOriginal }) => playback` · `false` | crossfade | your own switch animation |
| `motion` | `boolean` | `true` | `false` switches without movement |
| `class` | | | |

## Accessibility

The shown text has the right `lang` (and `dir` for right-to-left languages), so screen readers pronounce each version
in its own language; it is a polite live region, so the new version is read after a switch. The switch is a real
button whose name says what it will show. Loading and failure are announced (`role="status"`). With reduced motion or
`motion={false}` the versions swap without the crossfade.

## Composed of

Button (the switch, retry), Skeleton (loading); `play` on the motion engine; `Intl.DisplayNames` for language names.
