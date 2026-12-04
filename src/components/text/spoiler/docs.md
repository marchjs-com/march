# Spoiler

Text, or a whole block, hidden until the reader asks for it: blurred (default), covered with a solid bar, or with a
grainy noise. A click, Enter or Space reveals it with a short unblur; `hideAgain` lets a second press hide it.

```tsx
import { Spoiler } from "march/text";

<p>Finalde <Spoiler>kahraman kendi babasıyla karşılaşıyor</Spoiler>.</p>
<p>Cevap: <Spoiler variant="bar" hideAgain>42</Spoiler></p>
<Spoiler block variant="noise" labels={{ hint: "Bölüm 5'ten görüntü" }}><Picture src="/kare.jpg" alt="…" /></Spoiler>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `variant` | `blur` · `bar` · `noise` | `blur` | the cover |
| `revealed` / `bind:revealed` | `boolean` / accessor | `false` | shown |
| `onRevealedChange` | `(revealed) => void` | | |
| `hideAgain` | `boolean` | `false` | a second press hides it |
| `block` | `boolean` | `false` | a block with a hint in the middle |
| `labels` | `{ show, hide, hint }` | translated | every text |
| `reveal` | `(content, { variant }) => playback` · `false` | unblur | your own reveal, or none |
| `motion` | `boolean` | `true` | `false` reveals without movement |
| `class`, `children` | | | the hidden content |

## Accessibility

While hidden the spoiler is a button named "Spoiler, show" (translated, `aria-expanded="false"`) and its content is
`aria-hidden` and `inert`: a screen reader does not read it and links inside cannot be reached. Once shown the content
is ordinary text again (or, with `hideAgain`, the button says "Hide spoiler"). The covers keep the text's length, so
nothing jumps when it is revealed. With reduced motion or `motion={false}` it appears without the unblur.

## Composed of

`play` on the motion engine (filter and opacity only), `isActivateKey`.
