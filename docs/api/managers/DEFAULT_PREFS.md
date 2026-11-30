`DEFAULT_PREFS` is the starting set of accessibility preferences of the accessibility manager: follow the system for
motion, normal contrast, 100 % text size, and no extra underline, spacing or focus ring. It is the value `a11y.reset()`
returns to and the default of `configureA11y({ defaults })`.

## When to use

- To start your own defaults from the standard ones: `{ ...DEFAULT_PREFS, strongFocus: true }`.
- To compare the person's current choices against the defaults, for example to highlight changed settings.
- Everyday code reads `a11y.prefs()` (the current values) and changes them with `a11y.set(...)`.

## The fields

- `motion: "system"` — animations follow the OS "reduce motion" setting; `"reduce"` always reduces, `"full"` always
  runs.
- `contrast: false` — no extra text and border contrast.
- `fontScale: 1` — text size multiplier (1 = 100 %); allowed values are clamped to 0.85 to 2.
- `underlineLinks: false` — links underline only on hover.
- `textSpacing: false` — no WCAG 1.4.12 spacing (line height 1.5, letter 0.12em, word 0.16em).
- `strongFocus: false` — normal focus ring instead of a thick one.

## How it works

It is a constant object. The manager uses it as `config.defaults`: a visitor with nothing stored starts from these
values, a stored record with missing or invalid fields falls back to them, and `reset()` and `dispose()` apply them.
Applying means setting attributes on `<html>` (`data-m-a11y-contrast`, `-links`, `-spacing`, `-focus`), a root font size
for `fontScale`, and the motion override of the animation engine.

## Example

```ts
import { configureA11y, DEFAULT_PREFS, a11y } from "march/managers";

// A reading app: start with larger text and spacing, the visitor can still change them
configureA11y({ defaults: { ...DEFAULT_PREFS, fontScale: 1.15, textSpacing: true } });

const changed = () => JSON.stringify(a11y.prefs()) !== JSON.stringify(DEFAULT_PREFS);
```

## Common mistakes

- Mutating `DEFAULT_PREFS` directly: spread it into a new object.
- Setting `fontScale` outside 0.85 to 2: it is clamped, not rejected.
- Passing a partial `defaults` object: give the full set, spread from `DEFAULT_PREFS`.
