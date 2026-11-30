`FeatureGrid` presents what a product does as a grid of small tiles, each with an icon, a title and a sentence of text. It
is the "what you get" section of a landing page, in four looks: cards, plain, list and an asymmetric bento showcase.

## When to use

- A set of features, benefits or steps that read at a glance: **FeatureGrid**.
- Plans and prices: `Pricing`. Customer quotes: `Testimonials`. Numbers: `StatsBand`.
- One long explanation with pictures that change as you scroll: `ScrollStory`.

## How it works

Each item is `{ icon?, title, body?, href?, tone?, span?, media? }`. A tile is a list row (icon at the lead, the title as an
`h3`, the text as a paragraph); in `cards` and `bento` it sits in a `Card`. Tiles in a row have equal height and on phones
the grid becomes one column.

- `cards` (default): cards in `cols` columns (2, 3 or 4; default 3); icon tiles cycle through the theme tones so the
  grid is colourful.
- `plain`: no boxes, icon and text only (dense marketing pages). The icon tone is `primary`.
- `list`: two columns with the icon beside the text, like a checklist of benefits.
- `bento`: tiles of different sizes (`span`: `normal`, `wide`, `tall`, `big`), each with optional `media` (a picture, a
  chart, a piece of UI) at the bottom. It ignores `cols`.
- `href` makes the title a link and the whole tile gets the link look. `tone` sets one tile's icon colour (`primary`,
  `info`, `success`, `violet`, `warn`, `pink`, `teal`).
- **Pointer light.** In `cards` and `bento`, a soft glow and border light follow the pointer across the grid; one listener
  serves every tile. `spotlight={false}` turns it off.
- **Entrance.** Tiles enter one after another with `Reveal` (`reveal`, default `"up"`; `"none"` disables it).

## Props

- `items` (required) — the features.
- `variant` — `"cards"` (default), `"plain"`, `"list"` or `"bento"`.
- `cols` — `2`, `3` (default) or `4`; used by `cards` and `plain`.
- `spotlight` — pointer light on cards and bento (default true).
- `reveal`, `class` — as above (`class` on the root `.m-fg`).

## Example

```tsx
import { FeatureGrid } from "march/landing";
import { zap, shield, globe } from "march/icons";

function Why() {
  return <FeatureGrid
    variant="cards"
    cols={3}
    items={[
      { icon: zap, title: "Fast by default", body: "Components run once; only the changed text node updates." },
      { icon: shield, title: "Safe", body: "Escaping and strict CSP support are built in.", href: "/docs/security" },
      { icon: globe, title: "Global", body: "Translations, right-to-left text and locale-aware formats.", tone: "teal" },
    ]}
  />;
}
```

## Accessibility and keyboard

Each tile is an `article` with an `h3` title, so the grid reads as a list of titled items. A linked tile has an ordinary
link inside the title (one tab stop per tile). The pointer light is purely visual. Reduced motion shows tiles without the
entrance.

## Common mistakes

- Using `cols` with `bento` or `list`: bento ignores it and list is always two columns.
- Giving every bento tile `span: "big"`: the shape of the grid comes from the mix; use `big` and `tall` sparingly.
- Putting several sentences in `body`: tiles are scanned, not read; keep it to a line or two.
- Icons without a title: the title is required and is what screen readers announce.
