# KineticText

Text that moves in: typed with a caret, scrambled into place, word by word, letter by letter, line by line, or with any
of the 56 animations of `march/motion/text`. It plays the first time it comes into view (or at mount, on hover, or
each time `play` changes) and can loop: in, hold, out, again.

```tsx
import { KineticText } from "march/text";

<KineticText as="h1" text="Build fast, ship small" effect="words" />
<KineticText text="npm is not needed" effect="scramble" trigger="hover" />
<KineticText text="Merhaba · Hello · مرحبا" loop={2000} />
```

The marquee / ticker is `Marquee` (march/typography, OverflowText's endless ticker); text along a curve is `TextOnPath`.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `text` | `string` / accessor | | the text; a new text plays again |
| `effect` | `typewriter` · `scramble` · `words` · `letters` · `lines` · animation | `typewriter` | a function such as `wave` or `glitch` from `march/motion/text` replaces the built-in ones |
| `trigger` | `visible` · `mount` · `hover` · `manual` | `visible` | what starts it |
| `play` | any / accessor | | each change plays again (a counter, a step) |
| `loop` | `boolean` / ms | `false` | in, hold (ms, default 1600), out, again |
| `by` | `char` · `word` · `line` | per effect | split unit |
| `duration`, `stagger`, `delay` | ms | per effect | timing |
| `easing` | engine easing | per effect | `"expo"`, `"spring"`… |
| `caret` | `boolean` | `true` | the typing caret |
| `as` | `span` · `p` · `h1`–`h4` · `strong` · `div` | `span` | the element |
| `motion` | `boolean` | `true` | `false` shows the text at once |
| `onDone` | `() => void` | | after each run |
| `class` | | | |

```tsx
import { glitch } from "march/motion/text";
<KineticText text="SYSTEM READY" effect={glitch} duration={900} play={$step} trigger="manual" />
```

## Accessibility

The element always holds the real text: while it moves, a visually hidden copy is read and found by search and the
moving letters are `aria-hidden` (splitText), so a screen reader never hears letters one by one. With reduced motion
or `motion={false}` the text is shown at once; loops stop too. Nothing moves before the text is in view.

## Composed of

The text animations of `march/motion/text` (typewriter, scramble, blurIn, rise, wipe; any other one you pass), the
motion engine, `whenVisible`.
