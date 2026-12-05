# GlossaryTerm

A word with its meaning. Hovering or focusing it shows a small card with the term and its definition; `href` also
makes the word a link to the glossary page. Write a definition with the word, or once for the whole app with
`setGlossary` (keys match without case; `aliases` match too).

```tsx
import { GlossaryTerm, setGlossary } from "march/text";

setGlossary({
  signal: { title: "Sinyal", definition: "Değişince ona bağlı yerleri güncelleyen değer.", aliases: ["sinyal", "signals"] },
  KVKK: "Kişisel Verilerin Korunması Kanunu (6698).",
});

<p>Bir <GlossaryTerm>sinyal</GlossaryTerm> değişince yalnız onu okuyan metin yenilenir.</p>
<p><GlossaryTerm term="kvkk" href="/sozluk#kvkk">KVKK</GlossaryTerm> uyumlu formlar.</p>
<GlossaryTerm definition="Hep aynı sırayla çalışan adımlar." variant="highlight">akış</GlossaryTerm>
```

A word without a definition is plain text (no tip, no hint). `glossaryEntry(term)` looks an entry up; `addGlossary`
adds entries.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `term` | `string` / accessor | the text inside | the glossary key |
| `definition` | `string` / accessor | from the glossary | wins over the glossary |
| `title` | `string` · `false` | the glossary's name, or the term | the tip's heading |
| `href` | `string` | the entry's `href` | the word is a link |
| `placement` | popover side | `top` | |
| `delay` | ms | `250` | hover delay (focus: at once) |
| `motion` | `scale` · `fade` · `none` | `scale` | the tip's entrance |
| `variant` | `dotted` · `underline` · `highlight` · `plain` | `dotted` | the word's look |
| `class`, `children` | | | the word as written |

## Accessibility

The word is focusable (`tabindex="0"`, `role="term"`, or a real link with `href`), and the tip is a `role="tooltip"`
linked with `aria-describedby`: a screen reader says the definition after the word. The tip shows on keyboard focus
at once and Escape hides it. Tooltips hold plain text only: put long explanations and links on the glossary page.

## Composed of

Tooltip.
