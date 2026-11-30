`MORPH_ICONS` is a small set of ready-made icon outlines that are drawn so that any one of them can morph into any other:
`play`, `pause`, `menu`, `close`, `plus`, `check` and `minus`. Each value is an SVG path `d` string for a 24 x 24 viewBox.
You use them as the `d` of a `<path>` and as the target names of **morphIcon**.

## When to use

- Start a morphing icon with a known shape: `<path d={MORPH_ICONS.menu} />`.
- Morph between these shapes: `morphIcon(path, "close")` (the name is looked up here).
- An ordinary static icon: use the icon set (`march/icons`); these outlines exist for morphing, not as a full icon
  library.
- Your own shapes that must morph with these: copy the pattern below.

## How it works

Every shape is three closed four-point quads (`M ... L ... L ... L ... Z`, three times). A bar is one quad, a
triangle-ish half of a play button is another. Shapes that need fewer parts collapse the extra quads into a single point
at the centre (12, 12) so they are invisible. Because every icon has exactly the same commands, two icons are tweened
number by number: no resampling, no wobble, each bar slides, rotates and thickens into the next one.

The values are filled outlines (use `fill="currentColor"`, no stroke). The object is `as const`, and the type
`MorphIconName` (`"play" | "pause" | ...`) is exported so that names in your code are checked.

| Name | Looks like | Made of |
|---|---|---|
| `play` | right-pointing triangle | two quads and a hidden dot |
| `pause` | two vertical bars | two quads and a hidden dot |
| `menu` | three horizontal lines | three bars |
| `close` | a cross | two diagonal bars and a hidden dot |
| `plus` | a plus | two bars and a hidden dot |
| `check` | a check mark | two bars and a hidden dot |
| `minus` | a horizontal line | a bar and two hidden parts |

## Returns

It is a plain object of strings, `Record<MorphIconName, string>`; reading a key gives its `d`.

## Example

```tsx
import { MORPH_ICONS, morphIcon, type MorphIconName } from "march/motion";

// A hamburger that becomes a close cross when the menu opens.
function MenuToggle(props: { open: boolean; onToggle: () => void }) {
  let path: SVGPathElement | undefined;
  let last: MorphIconName = "menu";
  const click = () => {
    props.onToggle();
    last = last === "menu" ? "close" : "menu";
    morphIcon(path!, last);
  };
  return <button aria-label="Menu" aria-expanded={props.open} on:click={click}>
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
      <path ref={(el) => { path = el; }} d={MORPH_ICONS.menu} />
    </svg>
  </button>;
}
```

## Common mistakes

- Giving the path a stroke and no fill: these are filled shapes, a stroke-only path draws their outlines thin.
- Mixing a hand-drawn icon of a different structure into the chain: it still works through resampling, but the motion
  is less clean than between two `MORPH_ICONS`.
- Mutating the object: treat it as read-only.
