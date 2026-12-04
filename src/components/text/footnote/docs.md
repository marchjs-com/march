# Footnote

A numbered note on a word or phrase, shown three ways:

- `side` (default): a sidenote beside the paragraph on wide screens (it floats to the end side; set `--m-fn-shift` to
  push it out into a margin your layout leaves for it). On narrow screens the number opens it in place.
- `tip`: the number opens a small floating panel (links in the note work).
- `inline`: the number opens the note right after the word.

```tsx
import { Footnote } from "march/text";

<article data-m-notes>
  <p>Türkiye'nin nüfusu <Footnote note="TÜİK, Adrese Dayalı Nüfus Kayıt Sistemi, 2025.">85 milyonu</Footnote> geçti.</p>
  <p>Kaynakça <Footnote mode="tip" note={<a href="/kaynaklar">tüm kaynaklar</a>} /> sayfasında.</p>
</article>
```

Numbers count themselves in reading order inside the nearest `[data-m-notes]` (or the page); `marker` sets your own
("*", "†", 12). Hovering or focusing a number lights up its sidenote and the word it belongs to.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `note` | text / nodes / accessor | | the note |
| `mode` | `side` · `tip` · `inline` | `side` | where it shows |
| `marker` | `string` / `number` | counted | the mark |
| `open` / `bind:open` | `boolean` / accessor | `false` | inline, tip, and side on narrow screens |
| `onOpenChange` | `(open) => void` | | |
| `wideFrom` | px | `900` | from this width the sidenote sits beside the text |
| `labels` | `{ ref, note }` (text or `(marker) => text`) | "Note 3" | names for screen readers |
| `motion` | `boolean` | `true` | `false` opens without movement |
| `class`, `children` | | | the word the note belongs to |

CSS: `--m-fn-width` (sidenote width, 13 rem), `--m-fn-shift` (how far it moves out into the margin, 0).

## Accessibility

The number is a real button inside `<sup>` named "Note 3" (translated). A sidenote beside the text is linked to its
number with `aria-describedby` and is a `role="note"`; an in-place note is controlled with `aria-expanded` /
`aria-controls`; the tip mode is a Popover (Escape and an outside press close it, focus stays on the number).
With reduced motion or `motion={false}` notes open without movement.

## Composed of

Popover (tip mode); `whenMedia` (wide or narrow), `play` on the motion engine.
