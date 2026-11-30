`deriveDark(light)` makes a dark mode from the colors of a light one, so a theme author edits one mode and gets a
sensible second one. It keeps the identity of the theme (the accent and the status colors) and rebuilds the neutrals:
a tinted dark canvas, readable text and a quiet border. `draftFromColor` uses it, and so does the "Make dark from light" button of the
editor's Colors tab.

## When to use

- A new theme where only the light mode is designed: **deriveDark**.
- You already have a hand-made dark mode: keep it; derive only to get a starting point.

## How it works

Everything is computed from `light.primary` and the light status colors:

- `bg`, `surface` and `raised` are very dark neutrals tinted by the accent (`raised` is the surface with 5% white).
- `text` is near-white tinted by the accent; `muted` is a mix of text and surface, then moved until it reaches 4.5:1
  on the surface.
- `border` is a faint mix of text and surface.
- `primary`, `special`, `success`, `warn`, `danger`, `info` and the eight `cat` colors keep their hue but are
  lightened until they reach 3:1 on the new surface (`ensureContrast`).
- `solid` is kept, and `onSolid` is chosen again for it (`onBrandFill`: white, or near-black when white would be hard
  to read).
- `stage` becomes the new `bg`. `mark`, `onMark` and `glow` are carried over; brand colors keep their `color` and
  drop any `soft` variant (it was made for the light surface).

## Parameters

- `light` — the `DraftColors` of the light mode.

## Returns

A new `DraftColors`; the input is not changed.

## Example

```ts
import { deriveDark, draftFromColor, contrastAudit } from "march/components/composite/theme-editor";

const draft = draftFromColor("#0e7490", "Ocean");
const dark = deriveDark({ ...draft.light, primary: "#7c3aed" });
console.log(contrastAudit(dark).filter((c) => !c.ok).map((c) => c.id)); // check what still needs a hand-made fix
```

## Common mistakes

- Expecting a brand-accurate result: it is a good starting point; check it with `contrastAudit` and adjust by eye.
- Deriving from a `light` whose `primary` is not a parseable color: the mixes fall back to the unchanged input.
