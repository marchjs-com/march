# AgeGate

An age check in front of content: alcohol, games and films with an age rating, mature media. People give their date of
birth in three fields in the locale's order (day · month · year in Turkish, month · day · year in American English), in
a DatePicker, or simply answer "Are you 18 or older?". The age is computed against the `now` clock; a 29 February
birthday counts from 1 March in other years. Old enough: the children are shown and `onPass` runs. Too young: a
blocked message, an exit (`onExit`) and, when you allow it, "I entered it wrong".

A pass can be remembered through the storage manager (`remember`: local across visits or session for this tab, with
an optional expiry). The date of birth never leaves the fields: it is neither stored nor handed to your hooks unless
`keepBirthDate` asks for it, and the card says so.

```tsx
import { AgeGate } from "march/account";

<AgeGate minAge={18} remember rememberFor="30d" onExit={() => history.back()}>
  <WineShop />
</AgeGate>
```

`ageOn(birthIso, date)` (whole years, the same rule) and `fieldOrder(locale)` are exported too.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `minAge` | `number` | `18` | the youngest age allowed |
| `mode` | `fields` · `picker` · `confirm` | `fields` | three fields, a DatePicker, or a yes / no question |
| `now` | `() => Date \| number` | real time | the clock the age is computed against |
| `remember` | `boolean` · `local` · `session` | off | remember a pass (storage manager); a pass for a lower age does not open a stricter gate |
| `rememberFor` | `number` (ms) · `"30d"` | no expiry | how long a remembered pass lasts |
| `storageKey` | `string` | `"age-gate"` | the key of the remembered pass |
| `keepBirthDate` | `boolean` | `false` | give the date to `onPass` and store it with the pass |
| `onPass` | `({ age, birthDate? }) => unknown` | | old enough (no `age` in the yes / no mode) |
| `onBlock` | `({ age }) => unknown` | | too young |
| `onExit` | `() => unknown` | | the "Leave" button of the blocked state |
| `retry` | `boolean` | `false` | "I entered it wrong" on the blocked state |
| `locale` | `string` | app locale | the field order and the date picker |
| `title` | node / text | | own heading content |
| `blockedContent` | node / text | | own blocked title and message |
| `children` | | | the content behind the gate |
| `labels` | `AgeGateLabels` | translated | every text (`lead(minAge)`, `question(minAge)`, `blockedLead(minAge)` …) |
| `icons` | `{ gate, blocked }` | glyphs | own icons, `false` hides one |
| `motion` | `rise` · `fade` · `none` · `false` · `(el, state) => playback` | `rise` | how the content or the blocked card comes in |
| `class` | | | |

## Accessibility

The check is a `group` named by its heading. The date is a `fieldset` with a legend ("Date of birth") and three
labelled numeric fields with `bday-day` / `bday-month` / `bday-year` autocomplete; a full field moves the focus to the
next, and Enter in any field continues. Errors are a `role="alert"` line the fields point to (`aria-describedby`) and
the fields turn `aria-invalid`. The blocked card is an alert. "I entered it wrong" puts the focus back in the first
field. With reduced motion or `motion={false}` the next state appears without movement.

## Composed of

TextInput and Field (the three fields), DatePicker (picker mode), Button (continue, yes / no, leave, retry),
LiveStatus (the spoken result); the storage manager remembers a pass.
