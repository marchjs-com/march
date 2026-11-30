`CtaBand` is the "ready to start?" band near the end of a page: a rounded panel with a title, a short lead and one or
more buttons over a themed background. It is the last push before the footer, the one place that asks the visitor to do
the thing the page is about.

## When to use

- The closing call to action of a landing page ("Start free", "Book a demo"): **CtaBand**.
- The first screen of the page: `Hero`.
- A heading and buttons in the middle of a section, without a panel: `SectionHead`.
- An email sign-up: `Newsletter` (a CtaBand can sit above it).

## How it works

`CtaBand` runs once. It builds a `SiteSection` (small vertical space) containing a rounded `.m-cta-panel`, and inside the
panel a `SectionHead` (size `lg`) with your `title`, `lead`, `actions` and `note`. Actions follow the usual rule: objects
become buttons (`{ label, href, onClick, variant, icon, iconEnd }`), nodes pass through, the first one is primary.
The texts accept a value or an accessor.

`variant` chooses the background:

- `gradient` (default): the brand gradient with grain and a light that follows the pointer.
- `mesh`: a gradient mesh and the pointer light.
- `glass`: dots, a glass layer and the pointer light.
- `plain`: a quiet grid on the page surface.
- `video`: a `VideoBackground` (brand tint) behind the copy; needs `video` (`{ src, poster? }`). Without it the panel is
  drawn without a video.

`backdrop={false}` removes the decorative layers and leaves a bare panel. When the panel scrolls into view it enters with
a `Reveal` (`reveal`: default `"scale"`; any Reveal effect, `{ from, to }`, or `"none"`). The copy is centred by default;
`align="start"` aligns it to the start.

## Props

- `title` (required) — the heading (text, node or accessor). `lead` — the text under it. `note` — small line under the
  buttons ("No card needed").
- `actions` — buttons (`SectionAction` objects or nodes); the first is primary.
- `variant` — `"gradient"` (default), `"mesh"`, `"glass"`, `"plain"` or `"video"`. `video` — the video of the `video`
  variant.
- `align` — `"center"` (default) or `"start"`.
- `backdrop` — decorative layers on or off (default true).
- `reveal` — entrance of the panel (default `"scale"`).
- `class` — extra class on the section (`.m-cta`).

## Example

```tsx
import { CtaBand } from "march/landing";
import { arrowRight } from "march/icons";

function EndOfPage() {
  return <CtaBand
    variant="mesh"
    title="Ready to build something fast?"
    lead="Start with the free plan. Upgrade when your team grows."
    actions={[
      { label: "Start free", href: "/start", iconEnd: arrowRight },
      { label: "Talk to us", href: "/contact" },
    ]}
    note="No card needed. Cancel any time."
  />;
}
```

## Accessibility and keyboard

The title is a heading and the buttons are normal buttons or links in the tab order. The decorative layers are hidden from
assistive technology. Text on the gradient and video variants is set for contrast against the background; check your
own brand colours if you change the theme.

## Common mistakes

- Using `variant="video"` without `video`: you get a plain panel, not a failure; add the video.
- Several `CtaBand`s on one page: the band loses its meaning; use one near the end and `SectionHead` elsewhere.
- Putting a long paragraph in `lead`: keep it to a sentence; the panel is a call to action, not an explanation.
