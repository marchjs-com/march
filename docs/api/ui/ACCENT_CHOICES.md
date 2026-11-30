`ACCENT_CHOICES` is the default list of colours that `AccentPicker` offers, in the order it shows them: `"primary"` (the
theme's own colour), the five HADİ brand colours (`brand-orange`, `brand-blue`, `brand-green`, `brand-purple`,
`brand-pink`), `brand-gold`, and the semantic colours `info`, `success`, `danger` and `neutral`. It is a read-only array
of colour tokens (`ColorToken`).

## When to use

- You build your own accent menu and want the same default set: `ACCENT_CHOICES.map(...)`.
- You want a shorter or different list: do not edit this array; pass your own `choices` to `<AccentPicker>`, or filter
  it first (`ACCENT_CHOICES.filter((c) => c !== "danger")`).
- You validate a stored accent: `ACCENT_CHOICES.includes(token)`. Note that `setAccent()` itself accepts any token from
  the full colour palette (`COLOR_TOKENS`), not only these eleven.

## How it works

It is a plain constant array typed `readonly ColorToken[]`; nothing reactive. `AccentPicker` uses it when you do not give
`choices`, and shows each token with a swatch and an English label (`Theme`, `Orange`, `Blue`…) translated through the
active locale. `"primary"` is drawn as a swatch of the current theme, because it means "no override".

## Example

```tsx
import { AccentPicker, ACCENT_CHOICES } from "march/ui";

// Offer only the brand colours (drop the semantic ones); "primary" stays as "theme colour"
const brandOnly = ACCENT_CHOICES.filter((c) => c === "primary" || c.startsWith("brand-"));

export const Toolbar = () => <AccentPicker choices={brandOnly} label="Colour" />;
```

## Common mistakes

- Trying to `push` into it. It is typed `readonly` (and shared by every picker); build a new array instead.
- Dropping `"primary"` from a custom list and then having no way back to the theme's own colour.
