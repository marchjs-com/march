`BranchingStory` is a choose-your-own-path story. You describe passages (a title, a body, and the choices that lead to
other passages); the reader reads one passage at a time, picks a choice, and the page turns to the next one. The path they
took is shown as a trail they can rewind, and the endings they have found are counted. It turns a product explanation into
something the visitor steers ("Which describes you?"), a quiz or a short interactive story.

## When to use

- A guided, branching explanation or story where the next passage depends on a choice: **BranchingStory**.
- A linear story told while the reader scrolls: `ScrollStory`.
- A linear sequence of slides: `Presentation`.
- A form with conditional steps: a `Wizard`, not a story.

## How it works

You pass `passages`, an object keyed by id, and `start`, the id of the first one. A passage is
`{ title?, body, media?, choices?, ending?, color? }`. Each choice is `{ label, to, note? }`, where `to` is the id of
another passage.

- A passage with **no `choices`** is an ending. It shows its `ending` name in a badge, and a "Start again" button (plus
  your `action`, if any) instead of choices.
- The **path** (the ids visited, from `start`) is kept in a signal. Every choice adds an id; the trail at the top lists
  one crumb per step, labelled with the choice that led there, and clicking a crumb rewinds the story to it.
- **Endings found** are counted against all the endings reachable from `start` (see `storyEndings`), shown as
  "Endings found: 1 / 3". An ending counts however it was reached, including by a path you gave from outside.
- **Turning the page.** When a choice is picked, its button pulses and the others fade, then the new passage swings in
  (`transition`: `turn` (default, a 3D page turn), `slide`, `fade`, `none`, or a function returning your own keyframes).
  Going back animates from the other side; right-to-left text mirrors the direction. Reduced motion skips the movement.
  Focus moves to the new passage's heading.
- **Keys.** With `keys` (default true) each choice shows its number and the keys 1–9 pick it, while the focus is
  inside the story.
- **Missing passages.** A `to` that matches no passage shows the "missing" text instead of crashing.
- The stage keeps at least `minHeight` (default `20rem`) so passages of different lengths do not jerk the page.

## Props

- `passages` (required), `start` (required) — the story.
- `path` — the visited ids, to restore a saved position or drive the story from outside (a value or accessor).
  `onChange(path)` is called after every choice or rewind with the new path.
- `trail` (default true) — the breadcrumb trail. `endings` (default true) — the endings counter.
- `restart` (default true) — the "Start again" button at an ending. `action` — extra content next to it (a call to action).
- `keys`, `minHeight`, `transition`, `label` (default "Story"), `class`.
- `renderChoice(choice, index)` — draw the inside of a choice button yourself; the button, its key and its motion stay.
- `labels` — texts the story writes: `path`, `start`, `endings(found, total)`, `missing`, `end`, `endingPrefix`, `restart`;
  the defaults are translated.

## Example

```tsx
import { BranchingStory } from "march/landing";
import { Button } from "march/ui";

function Quiz() {
  let $saved: string[] = [];
  return <BranchingStory
    start="intro"
    label="Find your plan"
    onChange={(p) => { $saved = p; }}
    action={<Button href="/pricing">See pricing</Button>}
    passages={{
      intro: {
        title: "How big is your team?",
        body: "Pick the closest one.",
        choices: [
          { label: "Just me", to: "solo", note: "Free forever" },
          { label: "A growing team", to: "team" },
        ],
      },
      solo: { title: "Start free", body: "The free plan covers you.", ending: "The solo path" },
      team: { title: "Go Pro", body: "Pro adds shared projects.", ending: "The team path" },
    }}
  />;
}
```

## Accessibility and keyboard

The root is a labelled `section`; the trail is a breadcrumb navigation named "Your path"; choices are real buttons in an
ordered list. After every change focus moves to the new passage's heading so screen readers start reading it. Number keys
are an extra, not the only way.

## Common mistakes

- A `choices` array that is empty on a passage you meant as a normal one: no choices means an ending.
- A `to` with a typo: the reader lands on the "missing" passage. Check every `to` against the keys of `passages`.
- Passing a fixed array as `path` and expecting later changes of your variable to move the story: a fixed value is read
  once; pass an accessor or signal to drive the story, and use `onChange` to learn where the reader went.
- Huge passages: the page does not jump, but the stage is tall; keep each passage short.
