# BadgeDesigner

Name badges and labels for an event, designed once and printed for everyone. Type or paste the people one per line
("Name; Role; Company", or commas and tabs from a spreadsheet); pick a size (card 86 × 54 mm, lanyard 100 × 140 mm,
sticker label 70 × 37 mm), a layout, an accent band, the event's name and whether each badge carries a QR code (its
text is the person's `code`, or yours through `code`). Every badge appears at its real size on PrintPreview sheets
with dashed cut lines, ready to print or save as PDF. Conferences, meetups, school events, a parcel label run.

```tsx
import { BadgeDesigner } from "march/events";

<BadgeDesigner event="HADİ Meetup" bind:people={$people} />
<BadgeDesigner people={guests} size="lanyard" accent="brand-purple" code={(p) => `https://example.com/t/${p.code}`} controls={false} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `people` | `{ name, role, org, code }[]` | two examples | `bind:people` |
| `event` | `string` | "HADİ Meetup" | `bind:event` |
| `size` | `card` `lanyard` `label` | `card` | `bind:size` |
| `layout` | `horizontal` `vertical` | `horizontal` | `bind:layout` |
| `accent` | theme token | `brand-orange` | `bind:accent` |
| `accents` | theme tokens | six | |
| `qr` | `boolean` | `true` | `bind:qr` (labels have no room for one) |
| `code` | `(person) => string` | `code`, else the name | the QR text |
| `controls` | `boolean` | `true` | false: only the sheets |
| `labels` | `{ people, peopleHint, event, size, card, lanyard, label, layout, horizontal, vertical, accent, qr, count(n), badge(name) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | new badges pop in |
| `class` | | | |

Also exported: `parsePeople(text)`, `BADGE_SIZES`.

## Accessibility

Each badge is an image named "Badge of Ayşe Yılmaz" in the preview (the printed sheet carries the text itself). Every
control is labelled; the size and layout switches are named radio groups, the accents a radio group of swatches, the
QR switch a labelled switch.

## Composed of

PrintPreview (sheets, print, PDF), QrCode, Segmented (size, layout), Swatch (accent), Toggle (QR), TextInput (event),
Textarea (people).
