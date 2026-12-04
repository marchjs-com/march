# CountdownOverlay

Big animated numbers over a viewfinder: the self-timer before a shot, a photo booth's "3, 2, 1", a stream's
"starting soon". Each new `count` pops in (or fades, flips, or plays your own animation, such as a text animation from
`march/motion/text`); a ring of ticks drains through each step and a white flash goes off at 0. `null` hides it. The
parent must be positioned. `countdown(from, { onTick })` runs the numbers for you.

```tsx
let $n = null
const shoot = async () => { if (await countdown(3, { onTick: (n) => $n = n })) take(); $n = null }
<div class="viewfinder"><video … /><CountdownOverlay count={$n} label="Smile!" ring flash /></div>
<CountdownOverlay count={$n} animation={(el, o) => scramble(el, o)} veil={false} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `count` | `number` / accessor / `null` | | each change animates in; `0` = done (flash), `null` = hidden |
| `label` | `string` / node / `false` | | text under the number |
| `animation` | `pop` `fade` `flip` `none` / `(el, { duration }) => …` | `pop` | how a number comes in |
| `ring` | `boolean` | `false` | twelve ticks that fade out through each step |
| `flash` | `boolean` | `false` | a white flash when the count reaches 0 |
| `interval` | `number` | `1000` | ms of one step (the ring's pace) |
| `veil` | `boolean` | `true` | a soft dark veil behind the number |
| `motion` | `false` / `"none"` | | nothing moves |
| `class` | class value | | |

`countdown(from, { onTick(n), interval = 1000, signal })` calls `onTick(from)` at once and then every `interval` ms
down to 0; it resolves `true` at 0 and `false` when `signal` aborts or its owner goes away.

## Accessibility

The overlay is `role="timer"` and never takes pointer events. The numbers are announced through a polite live
region (the big digit itself is hidden from readers, so each number is read once). Reduced motion (or
`motion={false}`): the numbers change in place, the ring stays full and there is no flash.

## Composed of

—
