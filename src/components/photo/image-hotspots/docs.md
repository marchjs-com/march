# ImageHotspots

A picture with tappable spots on it: "shop the look" product tags on a room or an outfit, the parts of a machine,
places on an illustrated map, the people in a team photo. Each spot sits at a share of the picture's width and height,
so it stays on its thing at any size. A spot is a pulsing pin, or a small tag with its title and price that is always
visible; pressing it opens a Popover card with a picture, a title, a price, a line and a link. "Show tags" reveals every
label at once.

```tsx
import { ImageHotspots } from "march/photo";

<ImageHotspots src="/room.jpg" alt="A bright living room"
  spots={[
    { id: "lamp", x: 0.18, y: 0.32, title: "Arc lamp", price: "₺2.450", image: "/p/lamp.jpg", href: "/p/lamp" },
    { id: "sofa", x: 0.55, y: 0.68, title: "Linen sofa", price: "₺18.900", text: "Three seats, washable covers", href: "/p/sofa" },
  ]}
  onSpot={(s) => track("tag", s.id)} />
<ImageHotspots variant="tag" spots={parts}><Picture src={engine} alt="Engine" /></ImageHotspots>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src`, `alt` | `string` | | the picture (or give `children`) |
| `spots` | `{ id, x, y, title, price?, text?, image?, href?, cta? }[]` | | `x`, `y`: 0–1 of the picture |
| `variant` | `"dot"` · `"tag"` | `"dot"` | pulsing pins or always-visible tags |
| `open` | spot id | | the open card; `bind:open` |
| `showAll` | `boolean` | `true` (dots) | the "Show tags" button |
| `color` | colour token | accent | the pins |
| `onSpot` | `(spot) => void` | | a card opened |
| `labels` | `{ showAll, hideAll, view, spot }` | translated | |
| `motion` | `boolean \| "none"` | `true` | the pulse |
| `children` | node | | your own media instead of `src` |
| `class` | | | |

## Accessibility

Every pin is a real button named by its spot ("Arc lamp"), one tab stop for the picture with the arrow keys moving
between pins; the card is a Popover dialog named the same, closed with Escape (focus returns to the pin). The picture
keeps its own `alt`. The pulse is decoration: an endless loop that stays still under reduced motion.

## Composed of

Popover (the card), Picture (the image and the card's picture), Button (the pins, the link, Show tags).
