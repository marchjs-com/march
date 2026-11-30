`LogoCloud` is the "trusted by" strip: a row of customer or partner logos under a small heading. It lines them up in a
grid or runs them as an endless ticker, and by default tones every logo down to one muted colour so no brand shouts over
the others. It is social proof at a glance, usually directly under the hero.

## When to use

- Logos of customers, partners, press or integrations: **LogoCloud**.
- Written quotes with names and faces: `Testimonials`.
- Headline numbers: `StatsBand`.
- A scrolling ticker of arbitrary content (not logos): `Marquee` from `march/ui`.

## How it works

Each logo is `{ name, src?, width?, height?, node?, href? }`. `name` is required: it is the accessible name.

- With `src`: an image drawn with `Picture`. Give `width` and `height` so the space is reserved and the page does not
  jump while images load.
- With `node`: any node you provide, such as an inline SVG, in place of an image.
- With neither: the `name` is drawn as a text wordmark, a quick placeholder.
- With `href`: the logo is a link (a node logo gets `aria-label` from `name`).

`variant`:

- `grid` (default): equal cells in as many columns as fit (minimum cell width about 9 rem); the cells fade in one after
  another (`reveal`: default `"fade"`, any Reveal effect, `{ from, to }` or `"none"`). The logos light up on hover.
- `marquee`: an endless ticker. The row is repeated until it is wider than the screen, with soft edges; it stops when it
  is off screen, `speed` is in px per second (default 40), reduced motion keeps it still, and the copies are hidden from
  screen readers so each name is read once.

`mono` (default true) paints the logos in one muted tone and gives full colour on hover; `mono={false}` shows them as they
are. `title` is the small heading above ("Trusted by teams at").

## Props

- `logos` (required) — the list.
- `variant` — `"grid"` (default) or `"marquee"`. `speed` — marquee speed.
- `title` — heading (text, node or accessor).
- `mono` — one tone (default true). `reveal` — entrance of the grid cells.
- `class` — extra class on the root.

## Example

```tsx
import { LogoCloud } from "march/landing";

function Trust() {
  return <LogoCloud
    title="Trusted by teams at"
    variant="marquee"
    speed={50}
    logos={[
      { name: "Atlas Bank", src: "/logos/atlas.svg", width: 120, height: 32, href: "/customers/atlas" },
      { name: "Nova Health", src: "/logos/nova.svg", width: 110, height: 32 },
      { name: "Kite Mobility", node: <svg viewBox="0 0 120 32" aria-hidden="true"><path d="M4 28 L20 4 L36 28 Z" /></svg> },
      // no image: the name is drawn as text
      { name: "Orbit" },
    ]}
  />;
}
```

## Accessibility and keyboard

Images get `alt` from `name`. Linked logos are normal links. In the marquee, the repeated copies are hidden from assistive
technology. Logos whose only content is decorative SVG should still have a meaningful `name`.

## Common mistakes

- Leaving out `width` and `height` for images: the strip shifts as they load.
- Light logos on a light page in `mono`: the tone follows the theme, but one-colour logos on a coloured band can vanish;
  check the contrast or turn `mono` off.
- Many logos in a marquee with a slow `speed`: the loop takes a long time to repeat; keep the row short.
