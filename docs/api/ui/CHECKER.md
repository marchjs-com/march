`CHECKER` is the string `"m-checker"`: the class name of March's one shared checkerboard background, the grey-and-white
squares you see behind a transparent colour in design tools. Put it on any element whose content may be partly
transparent (a colour sample, an alpha slider track, the stage behind a PNG) so the person can see how transparent it
is. Using the constant instead of typing the class keeps every checkerboard in your app and in March identical.

## When to use

- An element that shows transparency and is not a `Swatch` (Swatch already draws the checkerboard unless
  `checker={false}`): an opacity track, an image preview, a gradient stage.
- Not as decoration on solid content: with nothing transparent above it, the pattern is just noise.

## How it works

The class is defined in the Swatch stylesheet (`swatch.css`), so importing `CHECKER` from `march/ui` also brings that
CSS. It sets a `repeating-conic-gradient` background, sized by custom properties you can override on the element or
any ancestor:

- `--m-checker-size` — the size of one tile pair (default `.5rem`).
- `--m-checker-a` — the darker square (default `var(--m-surface-3)`).
- `--m-checker-b` — the lighter square (default `var(--m-surface)`).

Because the colours come from theme surfaces, the checkerboard follows light and dark themes on its own. GradientEditor
and ImageCropper use the same class with their own sizes.

## Example

```tsx
import { CHECKER } from "march/ui";

function OpacityPreview(props: { color: string; alpha: number }) {
  // the checkerboard sits under a layer painted with the colour at the chosen opacity
  // style objects only: March refuses string styles (CSP)
  return <div class={CHECKER} style={{ "--m-checker-size": "1rem", position: "relative", height: "6rem" }}>
    <div style={{ position: "absolute", inset: "0", background: props.color, opacity: props.alpha }} />
  </div>;
}
```

## Common mistakes

- Setting `background` on the same element: it replaces the checkerboard. Paint the colour on a child layer (as above)
  or as a second background layer.
- Putting `CHECKER` on an element that also needs its own background colour for text contrast: the text then sits on
  the squares. Keep the checkerboard on the sample, not on the label.
