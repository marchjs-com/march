`Hero` is the first screen of a website: the block a visitor sees before scrolling. It has one fixed structure (a small
pill above the title, a large title, a lead paragraph, one or more buttons, a small note) and seven stages behind or
beside that copy, chosen with `variant`. You give it the words and, for some variants, a picture, a video or layers; it
handles layout, the entrance animation, stacking on phones and the decorative backgrounds.

## When to use

- The top of a landing page, product page or documentation home: **Hero**.
- A heading for a lower section (title, lead, buttons) without a stage: **SectionHead** (inside a `SiteSection`).
- The "ready to start?" panel near the end of a page: **CtaBand**.
- A full-bleed video with your own content on top and no hero structure: **VideoBackground**.

## How it works

`Hero` runs once and returns a `<section class="m-hero">`. The copy is a `SectionHead` at its largest size, so the
title, lead, actions and note follow the same rules as everywhere else. The texts (`title`, `lead`, `note`, `eyebrow`)
accept a value or an accessor and stay live.

The `variant` picks the stage:

- `centered` (default): calm centred copy over a faint grid and a soft light.
- `split`: copy at the start, `media` at the end; they stack on phones. The copy aligns to the start by default.
- `video`: a `VideoBackground` (dark tint) behind the copy; needs the `video` prop. Without it you get only the copy.
- `mesh`: a gradient mesh with a pointer spotlight, a grid and grain.
- `aurora`: drifting colour blobs (the `Aurora` of `march/fx`) with grain; `colors` overrides the brand colours.
- `product`: copy, then `media` inside a window-like frame (glass overlay, optional bar with three dots) that starts
  tilted in 3D and flattens as you scroll it into view. `tilt={false}` keeps it flat, `frameBar={false}` drops the dots.
- `parallax`: your `layers` move at different speeds behind the copy and follow the pointer; see `Parallax`.

The copy enters with a `Reveal` (`reveal`, default `"up"`, staggered); `reveal="none"` shows it at once. Hero media is on
the first screen, so it loads eagerly with its size reserved (`HeroImage` needs `alt`, `width` and `height`): no layout
shift. Reduced motion keeps the product frame flat.

## Props

- `title` (required) — the heading; a string, node or accessor. Rendered as `h1` (see `level`).
- `highlight` — when `title` is a string that contains this text, its first occurrence is drawn with the brand gradient.
- `eyebrow` — the pill above the title ("New: v2"). `eyebrowHref` makes it a link; `eyebrowArrow` controls the arrow after
  a linked eyebrow (`true` shows "→", `false` hides it, a node replaces it).
- `lead` — paragraph under the title. `note` — small print under the buttons ("No card needed"). `children` — extra content
  under the note.
- `actions` — buttons as `{ label, href, onClick, variant, icon, iconEnd }` objects or nodes; the first is primary (see
  `actionButtons`).
- `variant` — the stage (above). `align` — `center` or `start` (default depends on the variant: `start` for `split`).
- `size` — `md`, `lg` (default) or `screen` (fills the viewport height).
- `level` — `1` (default, the page title) or `2` when the hero is not the top of the page.
- `media` — `split` and `product`: a `HeroImage` (`{ src, alt, width, height, … }`) or any node.
- `video` — `{ src, poster? }` for `video`. `layers` — `ParallaxLayer[]` for `parallax`. `colors` — aurora colours.
- `backdrop` — `false` removes the decorative layers (grid, mesh, aurora, dots, spotlight, grain). The `video` and
  `parallax` stages are not decorations and stay.
- `reveal` — entrance of the copy and of the `split` media: a Reveal effect (`fade`, `up`, `down`, `start`, `end`,
  `scale`, `blur`, `flip`), `{ from, to }`, or `"none"`.
- `frameBar`, `tilt` — `product` only, both default `true`. `class` — extra class on the section.

## Example

```tsx
import { Hero } from "march/landing";
import { arrowRight } from "march/icons";

function Home() {
  return <Hero
    variant="product"
    eyebrow="New: offline mode"
    eyebrowHref="/blog/offline"
    title="Build interfaces that stay fast"
    highlight="stay fast"
    lead="Components run once, signals update only what changed."
    actions={[
      { label: "Get started", href: "/start", iconEnd: arrowRight },
      { label: "Read the docs", href: "/docs" },
    ]}
    note="Free and open source. No card needed."
    media={{ src: "/img/app.png", alt: "The editor with a live preview", width: 1600, height: 1000 }}
  />;
}
```

## Accessibility and keyboard

The title is a real heading (`h1` by default). The frame bar dots and the eyebrow arrow are hidden from screen readers.
Buttons are normal buttons or links in the tab order. With reduced motion the product frame stays flat.

## Common mistakes

- Two `h1` on a page: give a hero that is not the page's first block `level={2}`.
- Using `variant="split"` or `"product"` without `media`: the stage is empty. Likewise `video` needs `video`, and
  `parallax` needs `layers`.
- An image without `width` and `height`: the type requires them; they reserve the space so the page does not jump.
- Putting a long paragraph in `title`: the title is set at the largest scale; use `lead` for sentences.
