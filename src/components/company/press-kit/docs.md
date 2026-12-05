# PressKit

Everything a journalist needs, on one page. The logos on the background each is made for (light, dark, brand) with a
download per format; the brand colours as swatches whose codes are copied on a press; the typefaces drawn in
themselves; the boilerplate ("About us") in a short and a long version with a copy button; key facts; photos with
their credits and files; the press contact; and one "Download everything" button for the whole kit. Sections rise in
as they come into view. A company's /press page, a product launch, an event's media page.

```tsx
import { PressKit } from "march/company";

<PressKit name="HADİ" download="/press/hadi-kit.zip"
  logos={[{ name: "Wordmark", src: "/press/wordmark.svg", files: [{ label: "SVG", href: "/press/wordmark.svg" }, { label: "PNG", href: "/press/wordmark.png" }] }]}
  colors={[{ name: "HADİ Orange", color: "brand-orange", codes: ["#FF6A2C"] }]}
  about={{ short: "HADİ makes …", long: "HADİ is …" }} facts={[{ label: "Founded", value: "2024" }]}
  contact={{ name: "Ece Demir", role: "Communications", email: "press@example.com" }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `name` | `string` | — | |
| `logos` | `{ name, src, background, files: { label, href }[] }[]` | | `background`: light, dark, brand |
| `colors` | `{ name, color, codes }[]` | | `color`: a theme token or a CSS colour; `codes` are copied |
| `fonts` | `string[]` | | each drawn in itself |
| `about` | `string` · `{ short, long }` | | a short / long switch when both |
| `facts` | `{ label, value }[]` | | |
| `photos` | `{ src, alt, href, credit }[]` | | |
| `contact` | `{ name, role, email, phone, photo }` | | |
| `download` | `string` | | the whole kit |
| `labels` | `{ title(name), logos, colors, fonts, about, short, long, copy, facts, photos, contact, all }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | sections rise in |
| `class` | | | |

## Accessibility

Real headings per section; every image has its alt text (logos are named by their name). Copy buttons show what they
copy ("#FF6A2C") and confirm with "Copied". Downloads are links with the `download` attribute.

## Composed of

Button (downloads, contact), CopyButton (codes, text), Swatch (colours), KeyValue (facts), Picture (logos, photos),
Segmented (short / long), Avatar (contact).
