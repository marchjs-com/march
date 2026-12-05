# IndexRail

The A–Z rail beside a long list on a phone: contacts, countries, songs. A press or a finger sliding along it picks the
letters it passes, a bubble beside the finger shows the letter, and each new letter can tick a haptic. `onPick` scrolls
your list there. The alphabet follows the locale (Turkish Ç, Ğ, I, İ, Ö, Ş, Ü under "tr"; `letters` replaces it);
letters without entries (`available`) are dimmed and skipped. A short rail folds its letters into dots.
GroupedList draws one with `index`.

```tsx
import { IndexRail, indexLetter } from "march/workspace";

const letters = [...new Set(contacts.map((c) => indexLetter(c.name)))]
<div sx={{ flex: "row" }}>
  <List … />
  <IndexRail available={letters} onPick={(l) => document.getElementById(`group-${l}`)?.scrollIntoView()} />
</div>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `onPick` | `(letter) => void` | | each letter the press or the finger reaches |
| `letters` | `string[]` | the locale's alphabet | own letters |
| `available` | `string[]` | all | letters with entries; the others are dimmed and skipped |
| `value` / `bind:value` | `string` | | the current letter (the list's top section) |
| `hash` | `boolean` | `false` | "#" first, for numbers and symbols |
| `bubble` | `boolean` · `(letter) => node` | `true` | the bubble beside the finger |
| `haptic` | `boolean` · kind | `"selection"` | a tick per new letter (march/behaviors/haptic) |
| `compact` | `auto` · `true` · `false` | `auto` | fold into dots when each letter would get under 14 px |
| `labels` | `{ rail, letter(l) }` | translated | the rail's name and the spoken letter |
| `motion` | `boolean` | `true` | `false`: the bubble does not pop |
| `class` | | | |

Helpers: `alphabetOf(locale)` gives a locale's index letters, `indexLetter(text, letters?, locale?)` the letter a text
files under ("çiçek" → "Ç" in Turkish, "Élodie" → "E", "42" → "#").

## Accessibility

The rail is one `slider` (vertical) named "Index" (translated): its value text is the current letter. The arrow keys
move to the previous / next letter with entries, Page Up / Down jump five, Home / End go to the ends, and typing a
letter jumps to it (or to the nearest letter with entries). The letters themselves are hidden from screen readers. Keep
the list itself reachable without the rail: it is a shortcut, not the only way. With reduced motion or
`motion={false}` the bubble does not pop; haptics are not motion and follow the user's haptic switch.

## Composed of

The drag behavior's `track()` (press and slide), the haptic behavior, `play` on the motion engine; no other component.
