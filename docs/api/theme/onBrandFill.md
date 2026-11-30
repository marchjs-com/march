`onBrandFill(bg)` answers one question: what colour should text or an icon be on top of a fill of colour `bg`? It returns `"#FFFFFF"` or `"#14181F"` (near-black).

## When to use

- You draw your own chip, avatar or banner with a brand-coloured background and need a readable label colour.
- Inside a theme, the same rule produces `--m-on-primary-fill`, `--m-on-danger-fill`, `--m-on-cat-1` and `--m-on-<brand>`, so for built-in components and themes you never call it yourself.
- For a general ratio check use `contrast`; for text *on a page* use `ensureContrast`.

## How it works

HADİ's brand rule: white is chosen when its contrast on `bg` is at least 2.6:1. White on saturated brand colours such as orange or sky blue reads well even though it is below the 4.5:1 body-text level, and it keeps the brand look; below 2.6 the rule compares white with near-black and returns the one with the higher contrast. So it prefers white more than a strict "best contrast" rule would. The input must be a hex colour.

## Example

```ts
import { onBrandFill } from "march/theme";

onBrandFill("#F2801F"); // "#FFFFFF" (white on orange, 2.6:1 or better)
onBrandFill("#FFD400"); // "#14181F" (near-black on yellow)

// A tag with a colour chosen by the user.
export const Tag = (props: { color: string; children?: unknown }) =>
  <span style={() => ({ background: props.color, color: onBrandFill(props.color) })}>{props.children}</span>;
```

## Common mistakes

- Expecting AA body-text contrast: the 2.6 threshold is for large or bold labels on brand fills. For small text on a fill check with `contrast`.
- Passing a translucent or CSS-variable colour: only hex is understood.
