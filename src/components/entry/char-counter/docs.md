# CharCounter

The counter of a text field: a bio, a post, an SMS, a meta description. Give it the field's value as an accessor and
put it under the field, or wrap the field with it. It counts what a reader counts — graphemes, so an emoji with a skin
tone, a family emoji and a Turkish "ğ" typed as g + ˘ each count once — or words, or UTF-8 bytes, or your own measure.
It shows "120 / 280" or a small ring that fills (ProgressRing), turns warning near the limit and danger over it, and
shows the overflow as "-12". Screen readers hear it only when a threshold is crossed, never on every key.

```tsx
import { CharCounter } from "march/entry";
import { TextInput, Textarea } from "march/forms";

let $bio = ""
<TextInput bind:value={$bio} />
<CharCounter value={() => $bio} max={160} />

<CharCounter max={280} variant="ring"><Textarea bind:value={$post} /></CharCounter>
<CharCounter value={() => $sms} max={140} count="bytes" warnAt={0.8} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `string` / accessor | | the field's text; without it the wrapped input or textarea is read |
| `max` | `number` | | the limit |
| `count` | `graphemes` · `words` · `bytes` · `(text) => number` | `graphemes` | what is counted (`countText` is exported) |
| `variant` | `text` · `ring` | `text` | "120 / 280", or a filling ring with what is left near the limit |
| `warnAt` | `number` | `0.9` | where the warning starts, as a share of `max` |
| `size` | `number` | `22` | ring diameter in px |
| `announce` | `boolean` | `true` | say the threshold crossings politely |
| `describe` | `boolean` | `true` | wrap mode: link the field to the counter with `aria-describedby` |
| `onLevelChange` | `(level, count) => void` | | `ok` · `warn` · `over` |
| `labels` | `{ count(n, max), total(n, max), left(n), over(n) }` | translated | every text |
| `motion` | `pulse` · `none` · `false` · `(el, level) => playback` | `pulse` | the ring's sweep and a pulse on a level change |
| `children` | node | | the field to wrap |
| `class` | | | |

In wrap mode the counter follows the field's `input` events; a value set by code alone is not seen there, so pass
`value` when the text also changes without typing.

## Accessibility

The visible numbers are hidden from screen readers; a text such as "Characters: 120 of 280" stands for them, and a
wrapped field is described by it (`aria-describedby`), so it is read on focus. A polite live region speaks only when
the count crosses the warning line ("Characters left: 20"), passes the limit ("Characters over the limit: 12") or comes
back under it. Warning and danger are not shown by colour alone: the number changes too ("-12"). With reduced motion
or `motion={false}` the ring does not sweep and nothing pulses.

## Composed of

ProgressRing (the ring), LiveStatus (the threshold announcements).
