`contrastOf(a, b)` returns the WCAG contrast ratio between two colours: a number from 1 (identical) to 21 (black on
white). It answers "can people read this text on this background?". `ColorPicker` shows it as the small "on white" and
"on black" badges with the grade AA, AA+ or AAA; call it yourself when you pick text colours for a theme or check a
user's choice.

## When to use

- Checking a foreground / background pair: body text, a badge, an icon on a button.
- Choosing between black and white text for a background the user picked: compute both and take the larger.
- To read a colour from text first, use `parse`; for the theme's own contrast helpers on hex strings, `theme/contrast`
  works on hex only, while `contrastOf` takes parsed colours.

## Parameters

- `a`, `b` — `{ r, g, b, a }` colours, for example from `parse`. The order does not matter. Alpha is ignored: both are
  treated as fully opaque, so mix a translucent colour onto its background first (`mix`) if that is what the person sees.

## Returns

A number between 1 and 21. The WCAG 2 thresholds: at least 4.5 for normal text (grade AA), at least 3 for large text
(from about 24px, or 19px bold) and for UI parts such as icons and borders, at least 7 for the stricter AAA.

## Example

```ts
import { contrastOf, parse } from "march/ui";

const white = parse("#ffffff")!;
const orange = parse("#f2801f")!;

contrastOf(orange, white);            // about 2.7: too low for body text
contrastOf(parse("#000")!, white);    // 21

// Pick readable text for any background
const bg = parse(userColor);
if (bg) {
  const text = contrastOf(bg, white) >= contrastOf(bg, parse("#000")!) ? "#ffffff" : "#000000";
}
```

## Common mistakes

- Passing colour strings: the arguments are `Rgba` objects, use `parse`.
- Passing a semi-transparent colour and expecting it to count: alpha is dropped.
- Treating the number as a verdict for every font size: 3 to 4.5 only passes for large text and non-text UI.
