# ConsentEmbed

Any third-party frame (a map, a social post, a form, a slide deck, a code sandbox) that loads nothing from the other
site until the reader clicks. First a placeholder card says what it is, who hosts it and what loading means; then the
frame. KVKK / GDPR friendly: nothing reaches the provider before the click.

```tsx
import { ConsentEmbed } from "march/text";

<ConsentEmbed src="https://maps.example.com/embed?q=Kadıköy" title="Ofisimiz" provider="Örnek Harita" consent="remember"
  description="Kadıköy, İstanbul" privacyHref="https://maps.example.com/privacy" allow="fullscreen" />
<ConsentEmbed src="https://forms.example.com/f/123" title="Başvuru formu" height={520} sandbox="allow-scripts allow-forms" />
```

- `consent="remember"` adds an "Always allow" box that stores the choice in the consent manager (`march/managers/consent`:
  a dated, versioned record the reader can withdraw); once allowed, the frame loads by itself.
- `consent="always"`: the app already has consent (its own banner); the frame loads at once.
- Video links (YouTube, Vimeo) have their own player with privacy hosts: `SafeEmbed` (march/library). ConsentEmbed is
  built on SafeEmbed's frame pieces (one frame maker, one CSP watch).

**CSP:** the hosts you frame belong in your page's `frame-src`; March adds none. When the page refuses the frame, the card
says so and offers "Open on …" instead. Only `https:` addresses and pages of your own site (`embedSrc(u)`) are framed.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` | `string` / accessor | | https, or a page of your own site; a new address starts over |
| `title` | `string` | | the card's heading, the frame's title, the region's name |
| `provider` | `string` | the host name | who hosts it |
| `description` | `string` | | one line under the heading |
| `aspect` | `number` | `16/9` | the box's shape |
| `height` | px | | a fixed height instead (forms, posts) |
| `poster` | image URL · node · `false` | a soft pattern | your own picture behind the card (never the provider's) |
| `consent` | `ask` · `remember` · `always` | `ask` | |
| `category` | consent category | `thirdParty` | a configured `thirdParty.<id>` for one provider |
| `notice` | text · node · `false` | translated | |
| `privacyHref` | URL | | linked in the notice |
| `allow` | `string` | | the frame's `allow` list |
| `sandbox` | `string` | scripts, same origin, popups, presentation | `""` is the strictest |
| `labels` | `{ load, notice, privacy, remember, open, blocked, loading, invalid }` | translated | every text |
| `swap` | `(card, frame) => playback` · `false` | crossfade | |
| `motion` | `boolean` | `true` | |
| `onActivate` | `(how: "frame" \| "link") => void` | | |
| `onLoad` | `(frame) => void` | | |
| `class` | | | |

## Accessibility

The whole is a named region (the title). The Load button is described by the notice (`aria-describedby`), so a screen
reader hears what loading means; the remember box is a real checkbox. Loading sets `aria-busy`; a refused frame and an
invalid address are announced (`role="status"`). The frame carries the title. With reduced motion or
`motion={false}` the card is replaced without the crossfade.

## Composed of

Button (load, open), Checkbox (remember), Spinner (loading), Picture (poster); SafeEmbed's `embedFrame` and
`onFrameBlocked`; the consent manager.
