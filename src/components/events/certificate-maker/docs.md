# CertificateMaker

Participation certificates for everyone who came. One design — a classic double frame, a modern band or a minimal
page, an accent colour and a seal that turns in — the words (title, the line before the name, the event, the date, a
sentence, up to three signers) and the list of names, one per line. Each certificate is one landscape page in
PrintPreview, so a single Print (or "Save as PDF") makes them all. With `verify`, each page carries a QR code to a
verification address of yours. Workshops, courses, volunteer days, school events.

```tsx
import { CertificateMaker } from "march/events";

<CertificateMaker event="March workshop" bind:names={$names} signers={[{ name: "Ayşe Yılmaz", title: "Host" }]} />
<CertificateMaker look="modern" accent="brand-blue" text="12 hours, İstanbul" verify={(n) => `https://example.com/v/${slug(n)}`} controls={false} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `names` | `string[]` | two examples | `bind:names` |
| `title` | `string` | "Certificate of participation" | `bind:title` |
| `lead` | `string` | "This is to certify that" | |
| `event` | `string` | "March workshop" | `bind:event` |
| `date` | ISO · `Date` | today | |
| `text` | `string` | | a sentence under the event |
| `signers` | `{ name, title }[]` | | up to three |
| `look` | `classic` `modern` `minimal` | `classic` | `bind:look` |
| `accent` | theme token | `brand-gold` | `bind:accent` |
| `accents` | theme tokens | six | |
| `verify` | `(name) => string` | | a QR code per page |
| `paper` | `a4` `a5` `letter` `legal` | `a4` | always landscape |
| `controls` | `boolean` | `true` | |
| `labels` | `{ names, namesHint, title, event, style, classic, modern, minimal, accent, count(n), verify(name), page(name) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | the seal turns in, a new look fades in |
| `class` | | | |

## Accessibility

Each certificate is an article named "Certificate for Ayşe Yılmaz" with its text as real text (the printed PDF keeps
it selectable). The QR code is named "Verify the certificate of …". Controls are labelled; the look switch is a named
radio group and the accents a radio group of swatches.

## Composed of

PrintPreview (pages, print, PDF), QrCode (verification), Segmented (look), Swatch (accent), TextInput (title, event),
Textarea (names).
