# CvBuilder

Write a CV and see it as paper. On one side the editor: you (name, title, e-mail, phone, location, website), a
summary, experience and education entries to add, edit and remove, skills and languages as tags. On the other side the
CV itself, in one of three templates (classic: centred head and ruled headings; modern: a tinted side column with the
contact, skills and languages; compact: small and dense) and an accent colour of the theme, on A4 or Letter sheets in
PrintPreview, so Print and the browser's "Save as PDF" make the file. Below 60rem a switch shows one side at a time.

```tsx
import { CvBuilder } from "march/life";

<CvBuilder bind:value={$cv} />
<CvBuilder value={cv} template="modern" accent="brand-green" view="preview" paper="letter" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `{ name, title, email, phone, location, website, summary, experience, education, skills, languages }` | `emptyCv()` | `bind:value`; entries are `{ id, role, org, start, end, text }` |
| `template` | `"classic"` · `"modern"` · `"compact"` | `"classic"` | `bind:template` |
| `accent` | theme token | `"brand-blue"` | `bind:accent` |
| `accents` | theme tokens | six brand colours | the accent choices |
| `view` | `"both"` · `"edit"` · `"preview"` | `"both"` | `bind:view` |
| `paper` | `a4` `a5` `letter` `legal` | `a4` | |
| `labels` | every field, section and button name | translated | every text |
| `motion` | `boolean \| "none"` | `true` | entries slide in, a new template fades in |
| `class` | | | |

`emptyCv()` returns an empty CV to start from.

## Accessibility

Every input has a visible label; sections are native details / summary (Disclosure). Remove buttons name the entry
("Remove Designer"). The accent swatches are a radio group. The CV uses real headings (h1 for the name, h2 per
section) so the printed PDF has a structure. Icons in the contact line are decoration beside the text.

## Composed of

PrintPreview (paper, print, PDF), TextInput, Textarea, TagInput (editor), Button, IconButton (add, remove), Segmented
(template, view), Swatch (accent), Disclosure (sections).
