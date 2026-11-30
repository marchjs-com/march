`SectionHead` is the heading group that opens a section of a page: a small line above (the eyebrow), the title, a lead
paragraph, a row of call-to-action buttons and a small note, stacked and aligned as one block. Hero, SiteSection, CtaBand,
Faq, Newsletter and ProjectDetail all begin with this group. Using one component for it keeps type sizes, spacing and
the entrance the same across the whole site, and lets you use the same heading in your own blocks.

## When to use

- A heading with a lead and buttons at the top of a custom block: **SectionHead**.
- A whole section frame (width, spacing, background tone) with the heading inside: **SiteSection**, which already renders
  a SectionHead from its `eyebrow`, `title` and `lead` props.
- A full first screen with media: **Hero**.
- A heading inside a card or panel: **SectionHead** with `size="sm"`, or just an `<h3>`.

## How it works

It renders a `<div class="m-section-head m-section-head-<size> m-section-head-<align>">` and only the parts you gave:
eyebrow, title, lead, actions, note, then your `children`. Text parts accept a plain value or an accessor / signal, so
`title={$name}` stays live.

- **Eyebrow.** A string or number becomes uppercase text in the accent colour; any other value (a Badge, a pill) is used
  as it is. `eyebrowHref` turns the eyebrow into a link (`<a>`).
- **Title level.** `as` picks `h1` to `h6` (default `h2`). Choose by document structure, not by size: size is a separate
  prop.
- **Size.** `sm` (a card or form), `md` (a section, default), `lg` (a call to action), `xl` (a hero). `align` is `start`,
  `center` (default) or `end`; `width` is `"text"` (a readable line length, default) or `"full"`. All three accept a
  signal.
- **Actions.** `actions` takes action objects (see `sectionActions`: the first is primary, the others secondary) and/or
  your own nodes. The buttons are built once, for the size the head starts with (`lg` and `xl` heads get large
  buttons).
- **Entrance.** `reveal={true}` makes the parts rise one after another when the head scrolls into view; pass Reveal
  options to tune it. The default is no entrance.

## Props

- `eyebrow`, `eyebrowHref`, `title`, `titleId` (the title's `id`, handy for `aria-labelledby`), `lead`, `note`.
- `as` — `"h1"`–`"h6"`, default `"h2"`.
- `actions` — array of `{ label, href?, onClick?, variant?, icon?, iconEnd? }` and/or nodes, or one node.
- `align`, `size`, `width` — described above.
- `reveal` — `true`, Reveal options, or `false` (default).
- `children` — more content under the note.
- `class` — extra class on the root.

## Example

```tsx
import { SectionHead } from "march/landing";

function Intro() {
  let $name = "March";
  return <section aria-labelledby="intro-title">
    <SectionHead
      eyebrow="New"
      eyebrowHref="/changelog"
      title={`Meet ${$name}`}
      titleId="intro-title"
      lead="A signal-based UI framework with no virtual DOM."
      actions={[
        { label: "Get started", href: "/docs" },                    // primary
        { label: "View on GitHub", href: "https://github.com/…" },  // secondary
      ]}
      note="Free and open source"
      align="start"
      size="lg"
      reveal
    />
  </section>;
}
```

## Accessibility and keyboard

The title is a real heading; set `as` so the page outline stays correct (one `h1` per page). `titleId` lets the
surrounding `<section>` name itself with `aria-labelledby`. The buttons are native buttons or links reachable with Tab.

## Common mistakes

- Using `size="xl"` to get a bigger look from an `h2`: size and heading level are independent; set both.
- Expecting the action buttons to change size when `size` becomes a signal: they are built once.
- Passing an element to `actions` and expecting `variant` to apply: ready nodes pass through unchanged.
- Turning on `reveal` for a head that is already on the first screen: it still plays once on load.
