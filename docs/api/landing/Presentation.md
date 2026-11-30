`Presentation` shows a deck of slides in the browser: you write `Slide` elements as children, and it gives you a 16:9
stage, keyboard and touch navigation, a counter, a progress line, full screen, a speaker view with notes and a timer,
and a print layout. It is for talks, product tours and pitch decks that live on the web next to the rest of your site,
without exporting to another tool.

## When to use

- A talk, a demo walk-through or a pitch that is presented from a web page: **Presentation**.
- A guided sequence that the reader scrolls: `ScrollStory`.
- A choose-your-own-path sequence: `BranchingStory`.
- A carousel of cards that people browse freely: a normal list or `HorizontalScroll`, not a deck.

## How it works

`Presentation` runs once. It counts its `Slide` children (a string or number child becomes a title slide), shows only
the current one (the others are `inert` and `aria-hidden`) and moves between them with a transition. Position is a pair:
the slide and the **step** inside it. Steps come from `Appear` groups: "next" first reveals the remaining steps of a
slide and only then goes to the next slide; "previous" goes back the same way.

- **Navigation.** Right, Down, Page Down and Space go forward; Left, Up and Page Up go back; Home and End jump to the
  first and last position. In right-to-left text the horizontal arrows swap. Swiping the stage works on touch screens, and
  the previous / next buttons step through fragments too. The mouse wheel changes the position only while the deck is full
  screen or in the speaker view (a normal page keeps its own scrolling). Keys are ignored while the focus is in an input,
  textarea, select or editable element.
- **Controlled index.** Without props the deck keeps its own position. `index` plus `setIndex` makes it controlled
  (`bind:index={$slide}`): the slide number can live in a signal or in the URL, and a change from outside (the back
  button) opens that slide with no steps shown.
- **Transition.** `slide` (default), `fade`, `zoom`, `none`, or your own `(incoming, outgoing, direction) => void`;
  direction `1` is forward and is already mirrored in RTL. Reduced motion changes slides without movement.
- **Full screen.** The button and the `F` key (`fullscreen={false}` removes both).
- **Speaker view.** `presenter` renders the view inside the deck: the next slide as an inert preview, the notes of the
  current slide (its `notes` prop), and a timer (`timer={false}` hides it). The `P` key and a speaker button open
  `presenterUrl` in a pop-up window; that URL should render the same deck with `presenter`. Windows of one deck stay in step
  through a cross-tab channel named by `sync` (default `"deck"`; give each deck its own name when two decks share a site;
  `false` turns the sync off).
- **Print.** Printing (or saving as PDF) puts every slide on its own page with all steps visible.

## Props

- `children` — the slides.
- `index`, `setIndex` — the current slide (0-based) and the callback that makes it controlled.
- `transition` — see above. `label` — the accessible name of the deck (default "Presentation").
- `controls` (default true) — the row under the stage. `counter` — the "Slide 3 of 12" text: `true`, `false` or
  `(index, total) => content` (`index` is 0-based). `progress` (default true) and `progressColor` — the line under the stage.
- `presenter`, `presenterUrl`, `sync`, `timer`, `fullscreen` — as described above.
- `icons` — your own icons for `previous`, `next`, `speaker`, `fullscreen`.
- `labels` — every text the deck writes (`previous`, `next`, `speaker`, `fullscreen`, `pages`, `counter`, `deck`,
  `speakerView`, `upNext`, `end`, `notes`, `noNotes`, `elapsed`); the defaults are translated.
- `class` — extra class on the deck.

## Example

```tsx
import { Presentation, Slide, Appear } from "march/landing";

function Launch() {
  // the slide number lives in a signal, so the page can show it or sync it with the URL
  let $slide = 0;
  return <Presentation
    bind:index={$slide}
    label="Launch keynote"
    transition="zoom"
    presenterUrl="/keynote/presenter"
    counter={(i, total) => `${i + 1} / ${total}`}
  >
    <Slide layout="title" tone="brand" notes="Open with the customer story.">
      <h1>Meet March</h1>
    </Slide>
    <Slide notes="Three points, one breath each.">
      <h2>Why teams switch</h2>
      <Appear effect="up">
        <li>No re-renders</li>
        <li>Tiny bundles</li>
        <li>One mental model</li>
      </Appear>
    </Slide>
    {"Questions?"}
  </Presentation>;
}
```

## Accessibility and keyboard

The deck is a focusable `region` with `aria-roledescription="slide deck"` (translatable with `labels.deck`) and an
accessible name from `label`. Click it or tab to it, then use the keys above. The counter is a polite live region, so the
new position is announced; the progress line is decorative. Slides that are not current cannot be focused or read.

## Common mistakes

- Expecting arrow keys to work with the focus elsewhere on the page: the keys are heard on the deck (and on the page in
  full screen). Focus the deck first.
- Using two decks on one site without a different `sync` name: their windows start steering each other.
- Setting `presenterUrl` to a page that does not render a `Presentation` with `presenter`: the pop-up shows nothing useful.
- Passing `index` without `setIndex`: the prop is only the starting slide; later changes of it are ignored because the
  deck keeps its own position. Use `bind:index` or give both props to drive it from outside.
