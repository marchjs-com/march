# AgeBadge

An age rating badge for titles: "13+", "18+", "7+", or letter ratings such as "G", "PG-13", "TV-MA". The colour comes
from the rating through the theme's tones: all ages **success**, young ages (7+, PG) **info**, teens (13+, PG-13)
**warn**, adults (16+, 18+, R) **danger**. Content descriptors follow a thin divider, and `locked` adds a lock glyph and
"Locked" (a parental lock). It is a `Badge` underneath; outline, glass and the three sizes are its own looks.

```tsx
<AgeBadge rating="16+" descriptors={["violence", "language"]} />
<AgeBadge rating="PG-13" system="mpa" variant="glass" size="lg" />
<AgeBadge rating="18+" locked />
```

`ageTone(rating, system)` is exported for your own uses (a row's colour, a filter chip).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `rating` | string | — | shown as written |
| `system` | age, mpa | age | only the colour mapping |
| `descriptors` | string[] | — | after a divider |
| `variant` | outline, solid, glass | outline | glass over video |
| `size` | sm, md, lg | md | |
| `locked` | boolean | — | lock glyph and "Locked" |
| `label` | string | `t\`Rated ${rating}\`` | the accessible name |
| `labels` | `{ locked }` | `t` text | |
| `tone` | success, info, warn, danger | from the rating | your own colour |
| `class` | class | — | parts: `m-age-face`, `m-age-rating`, `m-age-divider`, `m-age-desc`, `m-age-lock`, `m-age-locked` |

## Accessibility

Screen readers hear one sentence from a hidden text: "Rated 16+: violence, language, Locked"; the visual face is hidden
from them so nothing is read twice. Colour is never the only signal: the rating is always written. RTL: the glass
accent edge mirrors.
