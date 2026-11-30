`Slide` is one page of a `Presentation`. It is a `<section class="m-slide">` with a body, a layout, a colour tone, an
optional decorative background and optional speaker notes. A slide has no behaviour of its own: the `Presentation`
around it decides which slide is visible, animates the change and reads the notes.

Slides are drawn on a fixed 16:9 stage and their type scales with the stage, so a slide looks the same on a laptop and on
a projector.

## When to use

- Every page of a deck: a `Slide` as a direct child of `Presentation`.
- A whole page of content that is not a deck: use `SiteSection`; a `Slide` is only meaningful inside a `Presentation`.
- Lines that appear one by one inside a slide: put an `Appear` in the slide.

## How it works

The `Presentation` collects its direct children that have the `m-slide` class. Only the current one is visible; the
others are `inert` and `aria-hidden`. A plain string or number you put directly in a `Presentation` is turned into a
`title` slide for you, which is handy for a list of section names.

- `layout` sets how the body is arranged: `content` (default: heading plus body), `title` (centred and large), `split`
  (two columns), `center` (everything centred) or `image` (full-bleed media).
- `tone` sets the colours: `plain` (default, the page surface), `inverse` (dark on light themes and the reverse) or
  `brand` (the brand gradient).
- `background` is a decorative layer placed behind the body (an `Overlay`, a `VideoBackground`, any node); it fills the
  slide.
- `notes` is plain text for the speaker. It is stored in the `data-notes` attribute and shown in the speaker view
  (`presenter`), together with the next slide and a timer. If a slide has no notes the view says so.
- `children` is the slide body, an ordinary tree of elements and components.

## Props

- `layout` — `"title"`, `"content"` (default), `"split"`, `"center"` or `"image"`.
- `tone` — `"plain"` (default), `"inverse"` or `"brand"`.
- `background` — node drawn behind the body.
- `notes` — speaker notes (a string).
- `class` — extra CSS class on the slide.
- `children` — the content.

## Example

```tsx
import { Presentation, Slide, Appear } from "march/landing";
import { Overlay } from "march/ui";

function Pitch() {
  return <Presentation label="Product pitch" transition="fade" presenterUrl="/pitch/presenter">
    <Slide layout="title" tone="brand" notes="Welcome everyone. Introduce yourself.">
      <h1>One codebase, every screen</h1>
    </Slide>
    <Slide layout="content" notes="Take about two minutes here.">
      <h2>Why it matters</h2>
      <Appear>
        <li>Components run once</li>
        <li>Signals update only what changed</li>
      </Appear>
    </Slide>
    {/* a bare string becomes a title slide */}
    {"Thank you"}
  </Presentation>;
}
```

## Accessibility and keyboard

Hidden slides are removed from the tab order and the accessibility tree, so only the current slide can be reached.
Keys live on the `Presentation` (arrows, Page Up / Down, Space, Home, End, `F`, `P`).

## Common mistakes

- Putting a `Slide` outside a `Presentation`: it renders but is never shown or hidden.
- Wrapping slides in another element: the deck only counts direct children with the `m-slide` class.
- Putting long text on a slide: the type scales with the stage but the stage has a fixed ratio; split long text over
  several slides or use `Appear`.
