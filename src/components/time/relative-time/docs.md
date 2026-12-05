# RelativeTime

"3 minutes ago", "in 2 hours", "yesterday" in a `<time datetime>` element that keeps itself true. Every RelativeTime on
the page shares ONE clock: each says when its text next changes and a single timer wakes for the earliest, so a feed of
500 posts updates once a second only while something is under a minute old, then once a minute, once an hour…; while the
tab is hidden nothing runs, and everything is brought up to date when it shows again. Intl.RelativeTimeFormat writes
the words in the locale; past `absoluteAfter` the text becomes a date. The full date is the hover title (or a Tooltip),
and the number rolls gently when it changes within a unit.

```tsx
import { RelativeTime } from "march/time";

<RelativeTime date={post.createdAt} />
<RelativeTime date={deadline} format="short" numeric="always" tip="tooltip" absoluteAfter={false} />
<RelativeTime date={ts} now={() => serverNow()} minUnit="minute" absoluteFormat={{ day: "numeric", month: "long" }} />
```

`relativeParts(diffMs, minUnit, maxUnit)` gives the value, unit and next change of a distance; `relativeClock()` shows
the shared clock (subscribers, whether its timer is set).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `date` | `Date` · ms · ISO text (or accessor) | — | the moment |
| `now` | `() => ms \| Date` | `Date.now` | the clock: server time, or a fixed date in tests |
| `numeric` | `auto` · `always` | `auto` | "yesterday" or "1 day ago" |
| `format` | `long` · `short` · `narrow` | `long` | the words' length |
| `minUnit`, `maxUnit` | `second` … `year` | `second`, `year` | the units used |
| `absoluteAfter` | ms · `false` | 30 days | farther than this: a date |
| `absoluteFormat` | Intl options · `(date) => text` | `{ dateStyle: "medium" }` | the date shown past the threshold |
| `tip` | `title` · `tooltip` · `false` | `title` | the full date on hover |
| `tipFormat` | Intl options · `(date) => text` | `{ dateStyle: "full", timeStyle: "short" }` | the full date |
| `timeZone` | IANA id | the device's | of the dates |
| `locale` | string | app locale | |
| `formatter` | `(date, now, parts) => text \| null` | — | your own text; null keeps the default |
| `motion` | `true` · `false` · `none` · `(el, from, to) => playback` | `true` | the rolling number |
| `class` | | | |

## Accessibility

A native `<time>` with a machine-readable `datetime`, so assistive tech and search engines get the exact moment. The
text changes quietly (no live region: a timestamp ticking is not news); the rolling digits are hidden from screen
readers, which read the number once. The full date is the `title`, or with `tip="tooltip"` a Tooltip that also shows on
keyboard focus. With reduced motion (or `motion={false}`) the number changes without moving.

## Composed of

CountRoll (the rolling number) and Tooltip (`tip="tooltip"`); the shared clock is `./scheduler.ts`.
