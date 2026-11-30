`resolveColor(token, element)` turns a theme colour name such as `"brand-orange"`, `"cat-3"` or `"primary"` into the
actual colour it has right now at a place in the page. Theme colours are CSS variables, so their value depends on the
active theme (light, dark, a custom palette) and on where in the DOM you ask. `ColorPicker` and `GradientEditor` use it
so that the palette swatches and preset gradients that list theme tokens show, and write, real colours.

## When to use

- A prop accepts either a CSS colour or a theme token and you need real numbers: for `parse`, `contrastOf`, a canvas,
  or a gradient string.
- You are about to put a token into a place that only understands CSS colours (`gradientCss`, a canvas, an SVG attribute
  that cannot use `var()`).
- For ordinary styling just use the token in CSS (`var(--m-primary)`); no need to resolve.

## Parameters

- `token` — a theme token (lower-case words joined with dashes: `brand-blue`, `cat-5`, `success`) or already a CSS
  colour.
- `el` — optional element to read the variables from. Use an element inside the themed area (the component's root) so a
  local theme override is respected. Without it, or without a DOM, nothing can be resolved.

## Returns

A CSS colour string. If `token` is already a colour (`#f2801f`, `rgb(…)`) or does not look like a token, it is
returned unchanged. Anything that looks like a token, a plain colour name such as `gold` included, is asked of the theme
first: the function looks up the theme variables that token stands for on `el` and returns the first value that is a
colour you can `parse`, so a theme that defines `gold` wins over the CSS name. When nothing is found (no element, server-side rendering,
the variable is not defined) the token comes back unchanged (`"gold"` stays `"gold"`, which `parse` can still read as a
CSS name in a browser), so check the result with `parse` if it matters.

## Example

```ts
import { resolveColor, parse, contrastOf } from "march/ui";

const root = document.querySelector(".m-app") as HTMLElement;

const orange = resolveColor("brand-orange", root);   // e.g. "#f2801f" in the active theme
resolveColor("#336699", root);                       // "#336699": colours pass through
resolveColor("brand-orange");                        // "brand-orange": no element, cannot resolve

// numbers for a contrast check
const c = parse(resolveColor("success", root));
if (c) contrastOf(c, parse("#ffffff")!);
```

## Common mistakes

- Calling it before the element is in the page: styles of a detached element are empty, so the token comes back
  unresolved. Resolve after the component is mounted.
- Resolving once and keeping the result across a theme switch: the answer belongs to the theme that was active.
- Assuming the result is always a colour: it is the token itself when nothing matched.
