# ThemeSwitch

The light / dark switch with the circular reveal: the new look grows as a circle from the switch itself (themeWave: a
View Transition with a clip-path), or arrives as a painted shape (`drip`, `spray`, `sweep`, `splat`). As a switch,
the track is a day sky that turns into a night with stars and the thumb a sun that becomes a moon with craters; as an
icon button, the sun's rays draw away and a shadow slides over it into a crescent. It sets the page's theme
(`theme.set`, remembered), or with `value` / `onChange` a theme of your own (a preview, a single card).

```tsx
import { ThemeSwitch } from "march/animation";

<ThemeSwitch />                                      // the page's light / dark, a circle from the switch
<ThemeSwitch variant="icon" shape="drip" />
<ThemeSwitch value={$mode} onChange={(m) => { $mode = m }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `"light"` · `"dark"` | the page's (resolved) | your own, with `onChange` |
| `onChange` | `(value) => void` | | given: the page's theme is left alone |
| `variant` | `"switch"` · `"icon"` | `"switch"` | |
| `shape` | `"circle"` · `"drip"` · `"spray"` · `"sweep"` · `"splat"` · `"none"` | `"circle"` | how the new look arrives |
| `duration` | ms | the shape's own | |
| `labels` | `{ label, toDark, toLight }` | translated | |
| `motion` | `boolean \| "none"` | `true` | `false`: the change lands at once |
| `class` | | | |

With `installThemeWave()` on (every restyle of the page as a wave), the page's wave plays from the switch instead of the
switch's own.

## Accessibility

The switch is a Toggle (`role="switch"`, named "Dark theme", `aria-checked`); the icon variant is an IconButton named
for what it does ("Switch to the dark theme") with `aria-pressed`. The drawings are decoration. Without View
Transitions, under reduced motion or with motion paused, the theme simply changes at once.

## Composed of

Toggle (switch), IconButton (icon); themeWave (march/motion) and the page theme (march/ui).
