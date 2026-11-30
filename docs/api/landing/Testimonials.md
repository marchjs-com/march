`Testimonials` shows what customers say about you. Every quote is a card with the quote text, an optional star rating, an
avatar, the person's name and their role. Four layouts present the same cards differently: a **grid** (equal rows), a
**marquee** (two endless rows drifting at different speeds), a **wall** (a masonry wall that fades out at the bottom with a
"Show more" button) and a **slider** (one card at a time with swipe, buttons and dots).

## When to use

- Quotes and reviews: **Testimonials**.
- Company logos instead of quotes: **LogoCloud**.
- Questions and answers: **Faq**.
- A single big quote: a plain `<blockquote>` or a Card.

## How it works

The component builds one card per item (a `Card` as `<figure>` with a `<blockquote>` and a `<figcaption>` whose person is a
`ListRow` with an Avatar). The layout comes from `variant`:

- **grid** (default): cards in `cols` columns (1, 2 or 3; default 3) which reduce on narrow screens. The cards enter with
  Reveal (rise, one after another).
- **marquee**: the items are split into two halves, each a `Marquee` row drifting at its own `speed` (`[28, 20]` px per
  second by default). The row repeats its strip until it is wider than the screen; the copies are hidden from screen
  readers. Motion stays still with reduced motion.
- **wall**: a masonry column layout that is clipped and faded at the bottom while closed. When there are more than 6
  items and `more` is not `false`, a "Show more" / "Show less" button toggles it (`aria-expanded`). With `more={false}` the
  whole wall is open.
- **slider**: a `Carousel` showing `cols` cards at a time (default 1), with swipe, buttons and dots; its accessible name is
  `labels.slider` ("Testimonials").
- **Card parts.** `rating` (number; a read-only star rating is drawn when the item has one and `rating` is not `false`),
  `ratingColor`, `avatar` (`false` hides the avatar; an item's `avatar` is an image URL, otherwise initials from the name),
  `quotes` (`false` removes the quotation marks).

## Props

- `items` — `{ quote, name, role?, avatar?, rating? }[]`. `name` is a string (it feeds the avatar initials).
- `variant`, `cols`, `rating`, `ratingColor`, `avatar`, `quotes`, `more`, `speed`.
- `reveal` — Reveal options or `false` (grid and wall only).
- `labels` — `{ more, less, slider, rating(value) }`: the button texts, the slider's accessible name and the rating's
  accessible text (default "<n> out of 5").
- `class` — extra class on the root.

## Example

```tsx
import { Testimonials, SiteSection } from "march/landing";

const quotes = [
  { quote: "We replaced three tools with one.", name: "Ada Lovelace", role: "CTO, Analytical Co.", rating: 5 },
  { quote: "Setup took an afternoon.", name: "Grace Hopper", role: "Engineer", rating: 5, avatar: "/people/grace.jpg" },
  { quote: "Support answered in minutes.", name: "Alan Turing", role: "Founder" },
];

function Reviews() {
  return <SiteSection eyebrow="Customers" title="Loved by builders">
    <Testimonials items={quotes} variant="marquee" speed={[24, 18]} />
    {/* or a wall that opens on demand */}
    <Testimonials items={quotes} variant="wall" labels={{ more: "Show all reviews" }} />
  </SiteSection>;
}
```

## Accessibility and keyboard

Each card is a `<figure>` with a `<blockquote>`, and the person is in a `<figcaption>` with `<cite>`. Ratings read as
"5 out of 5" (customisable). The wall button reports `aria-expanded`; the slider's buttons and dots are keyboard operable.
The marquee's duplicated cards are hidden from screen readers, and the movement stops with reduced motion.

## Common mistakes

- Passing a very short list to `marquee`: the strip repeats, so it works, but the same quotes appear twice quickly.
- Expecting `reveal` to affect marquee or slider: it applies to grid and wall only.
- Using fewer than 7 items in a `wall` and expecting a button: it appears only above 6 items.
- Leaving `avatar` out of every item and keeping `avatar` on: initials are shown, which is usually fine.
