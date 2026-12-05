# MorphIcon

An icon that turns into another one instead of swapping: the hamburger becomes a cross, play becomes pause, plus
becomes a check. Every shape of `MORPH_ICONS` (march/motion) is three four-point bars, so any two of them tween point
by point on the motion engine (`morphIcon`): a short spring that can be interrupted mid-way and turns back smoothly.

Shapes: `menu`, `close`, `play`, `pause`, `plus`, `check`, `minus`, `arrowLeft`, `arrowRight`, `chevronDown`,
`chevronUp`, `stop`, and your own (`icons`: 24 × 24 paths with the same commands, three `M L L L Z` bars).

```tsx
import { MorphIcon } from "march/animation";
import { IconButton } from "march/ui";

let $open = false;
<IconButton label={$open ? "Close menu" : "Open menu"} pressed={$open} on:click={() => { $open = !$open }}
  icon={<MorphIcon name={$open ? "close" : "menu"} />} />

<Button on:click={toggle}><MorphIcon name={$playing ? "pause" : "play"} /> {$playing ? "Pause" : "Play"}</Button>
<MorphIcon name={$saved ? "check" : "plus"} label={$saved ? "Saved" : "Not saved"} size={32} motion={{ duration: 600, easing: "bounce" }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `name` | shape name · path `d` | | the shape now; a change morphs to it |
| `icons` | `Record<string, string>` | | your own shapes by name |
| `size` | `number` (px) · CSS length | `1.25em` | follows the text by default |
| `label` | `string` | | accessible name when it stands alone (inside a named button leave it out) |
| `motion` | `true` · `false` · `"none"` · `{ duration, easing }` | `true` (380 ms spring) | |
| `class` | | | |

`morphShape(name, icons)` gives the path of a name; `MORPH_ICONS` lists the built-in shapes.

## Accessibility

Inside a button the icon is decoration (`aria-hidden`); the button's own name says what it does now ("Close menu"),
and `pressed` tells its state. Alone, `label` makes it an image with a name. Under reduced motion the shape changes at
once.

## Composed of

No other component: one SVG path and the motion engine's `morphIcon`.
