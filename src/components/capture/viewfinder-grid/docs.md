# ViewfinderGrid

Composition guides over a viewfinder: the rule of thirds, the golden ratio, a centred square crop, a crosshair or the
two diagonals. Thin SVG lines that stay 1 px at any size; a new kind fades in. The parent must be positioned.
`gridLines(kind, aspect)` gives the segments if you draw them yourself (into a photo, for example).

```tsx
<div class="viewfinder"><video … /><ViewfinderGrid kind={$grid} /></div>
<ViewfinderGrid kind="golden" opacity={0.35} m:color="brand-gold" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `kind` | `thirds` `golden` `square` `crosshair` `diagonal` `none` | `thirds` | `square`: the largest centred square |
| `opacity` | `0–1` | `0.55` | strength of the lines |
| `color` | color token | white | `m:color` works too |
| `motion` | `false` / `"none"` | | no fade when the kind changes |
| `class` | class value | | |

## Accessibility

Decorative: `aria-hidden`, no pointer events, nothing to focus. Reduced motion: kinds switch without a fade.

## Composed of

—
