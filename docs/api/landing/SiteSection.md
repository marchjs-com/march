`SiteSection` is the frame of one block of a website. A landing page is a stack of sections (features, pricing, FAQ,
call to action) and each needs the same things: a content width, vertical breathing room, a background tone and usually a
heading group. `SiteSection` does exactly that and nothing more: it renders a `<section>`, puts an optional heading group
(eyebrow, title, lead) at the top and your content below it. The heading group enters with a small Reveal animation.

## When to use

- Any block of a page that needs the standard rhythm and a heading: wrap it in **SiteSection**.
- Only the heading group, in a layout you control: **SectionHead**.
- The very first screen with a big headline and media: **Hero**.
- A card or panel inside a section: **Card**.

## How it works

It renders `<section class="m-ss m-ss-<tone> m-ss-w-<width> m-ss-s-<space>">` with an inner box (`.m-ss-inner`) centred
at the chosen width. If you give any of `title`, `eyebrow` or `lead`, a `SectionHead` is added above `children`.

- **Heading and labelling.** When there is a `title`, the section gets a generated id for it and
  `aria-labelledby` pointing at it, so assistive technology announces the section by name. The heading level is
  `level` (1, 2 or 3; default 2): choose by document outline.
- **Tone.** `plain` (default) no background; `muted` a slightly different surface; `inverse` dark-on-light inverted with its
  own text colours; `brand` a faint tint of the accent. Inside an inverse section text colours switch automatically.
- **Width.** The content is at most `narrow` 46 rem, `default` 72 rem, `wide` 84 rem, or `full` (edge to edge). The
  background always spans the full width.
- **Space.** Vertical padding: `none`, `sm`, `md` (default) or `lg`.
- **Entrance.** The heading group enters with Reveal (rise, one after another). `reveal={false}` shows it still; pass
  Reveal options to change the effect.
- Any other prop (`id`, `style`, `data-*`, `aria-*`) is set on the `<section>`; `class` is added to it. `tone`,
  `width` and `space` are read once into the class function; give `class` for anything dynamic.

## Props

- `eyebrow`, `title`, `lead` — the heading group (text or accessors).
- `align` — `"center"` (default) or `"start"`.
- `tone` — `"plain"` · `"muted"` · `"inverse"` · `"brand"`.
- `width` — `"narrow"` · `"default"` · `"wide"` · `"full"`.
- `space` — `"none"` · `"sm"` · `"md"` · `"lg"`.
- `level` — `1` · `2` · `3`.
- `reveal` — Reveal options or `false`.
- `id` — for anchor links (`<SiteNav links={[{ href: "#pricing" }]}>`).
- `class`, `children`.

## Example

```tsx
import { SiteSection, Pricing, StatsBand } from "march/landing";

function Landing() {
  return <>
    <SiteSection id="numbers" tone="muted" width="wide" space="sm">
      <StatsBand items={[{ value: 12000, label: "teams" }, { value: 99.9, decimals: 1, suffix: "%", label: "uptime" }]} />
    </SiteSection>

    <SiteSection id="pricing" eyebrow="Pricing" title="Simple, honest plans" lead="Start free. Upgrade when you grow.">
      <Pricing plans={[{ name: "Free", price: 0, cta: { label: "Start" } }]} />
    </SiteSection>

    <SiteSection tone="inverse" align="start" width="narrow" title="Ready to build?" />
  </>;
}
```

## Accessibility and keyboard

The `<section>` is named by its title through `aria-labelledby`, which makes it a navigable landmark. A section without a
title has no accessible name (give it `aria-label` yourself). Nothing in the frame is interactive.

## Common mistakes

- Using `level={1}` on several sections: one `h1` per page.
- Putting a full-bleed image in a section with `width="default"`: the inner box is centred and limited; use `width="full"`.
- Nesting a SiteSection in another to get a different background: put a Card or your own box inside instead.
- Expecting `tone` to react to a signal: it is read once; render a different section or toggle your own class.
