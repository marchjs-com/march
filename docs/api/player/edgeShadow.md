`edgeShadow(edge, color?)` returns the CSS `text-shadow` value that draws a caption edge: `outline`, `shadow`, `raised` or `depressed`. `none` gives the string `"none"`.

## When to use

- You draw caption text yourself and want the same edge styles as `CaptionOverlay` (`captionVars()` already puts this in `--m-cap-edge`).
- You preview the edge options in a settings panel.
- Not for ordinary text shadows: this is tuned for letters over video.

## Parameters

- `edge`: a `CaptionEdge`: `"none"`, `"outline"`, `"shadow"`, `"raised"` or `"depressed"`.
- `color`: the text colour (default `"#ffffff"`). It decides the edge colour: light text gets a dark edge, dark text a light one. A hex colour is measured; a named colour is treated as light except a short list of dark names (black, navy, maroon, purple, green, teal, olive, gray, grey).

## Returns

A string for the `text-shadow` property, in `em` units, so it scales with the caption size.

## Example

```tsx
import { edgeShadow } from "march/player";

export const Sample = () => (
  <p style={{ color: "#ffffff", textShadow: edgeShadow("outline", "#ffffff") }}>Merhaba</p>
);

edgeShadow("none"); // "none"
edgeShadow("raised", "#111111"); // a light highlight and a light edge for dark text
```

## Common mistakes

- Passing a colour you cannot measure (`rgb()`, `hsl()`): it counts as light, so the edge is dark even on dark text. Use a hex colour.
- Using it for box-shadow: it is a `text-shadow` list.
