`ScrollStory` tells a story while the visitor scrolls. A large picture (the media column) stays pinned beside the text;
as the steps of text scroll past, the step nearest the middle of the viewport becomes active and its picture
cross-fades in, the page dots follow, and the whole section can take on that step's colour. It suits product tours
("plan, build, ship") where each sentence has its own illustration, chart or UI fragment.

## When to use

- A guided sequence where text and picture must be seen together: **ScrollStory**.
- The same sections without pinning, just one after another: **SiteSection** or **FeatureGrid**.
- Dated entries with a scroll-filled line: **Roadmap**.
- Pictures that drift at different speeds: **Parallax**.

## How it works

The component builds a `<section class="m-story">` with a pinned column (`.m-story-pin`: the stage with all pictures plus
the dots) and a steps column (`.m-story-steps`: one `<article>` per step).

- **Active step.** On every scroll frame the step whose centre is nearest the viewport's centre becomes active
  (`active` signal). The matching picture gets `is-active`, the dots (PageDots, decorative) show the index, and
  `onStep(index)` is called whenever it changes (also once for the first step on start).
- **Transition.** The picture change uses the motion engine's swap: `"rise"` (default), `"fade"`, `"none"`, or your own
  `(incoming, outgoing, direction) => void`. `direction` is `1` when the new step is further down than the old one.
- **Colour.** With `theme` (default `true`) the section sets `data-m-color` to the active step's `color`; CSS
  transitions the background.
- **Narrow layout.** When the section's own width is under 820 px (a phone or a narrow column; measured on the section,
  not the window) nothing is pinned: each picture moves into its step card above the text, `is-stacked` is set, and no
  cross-fade happens, so a picture and its words are always seen together.
- A step whose `media` is a string (an emoji, a word) is drawn large in the middle of the stage.

## Props

- `steps` — array of `{ title, body?, media, color? }`. `media` is any node or a text; `color` is a theme colour token.
- `side` — media column side: `"end"` (default) or `"start"`.
- `theme` — `false` stops the section colouring.
- `onStep` — `(index) => void`.
- `dots` — `false` hides the dots under the picture.
- `numbers` — the number above each title: `true` (default "01", "02" …), `false`, or `(index) => node`.
- `transition` — `"rise"` · `"fade"` · `"none"` · function (see above).
- `class` — extra class on the section.

## Example

```tsx
import { ScrollStory } from "march/landing";

function Tour() {
  let $step = 0;
  return <>
    <ScrollStory
      onStep={(i) => { $step = i; }}
      steps={[
        { title: "Plan", body: "Sketch the app and its data.", media: <img src="/tour/plan.png" alt="Planning board" />, color: "brand-blue" },
        { title: "Build", body: "Write components, see them live.", media: <div class="demo-editor">live preview</div>, color: "brand-green" },
        { title: "Ship", body: "One command publishes it.", media: "🚀" },
      ]}
    />
    <p class="sr-only">Step {$step + 1}</p>
  </>;
}
```

## Accessibility and keyboard

All text steps are normal content in reading order, so a screen reader reads the whole story. Pictures not currently
shown on a wide layout are `aria-hidden`; in the stacked layout all pictures are exposed. The step number and the dots
are decorative. Give meaningful `alt` text to image media. There is nothing to tab to except what you put in a step.

## Common mistakes

- Steps that are much taller than the viewport: the "nearest the middle" rule then flips late; keep steps shorter than
  a screen.
- Relying on the pinned layout on small screens: under 820 px of section width it is replaced by cards.
- Putting the story in a container with `overflow: hidden`: it breaks the sticky pinning.
- Tying critical content to a colour only: the `color` is decoration.
