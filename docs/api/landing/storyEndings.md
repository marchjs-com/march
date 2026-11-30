`storyEndings` lists every ending of a branching story: the ids of the passages that have no choices and can be reached
from the starting passage. `BranchingStory` calls it once to know how many endings there are ("Endings found: 1 / 3"). You
can call it yourself to show your own progress, to test that a story has no dead branches, or to check that every ending
is reachable.

## When to use

- Counting or listing the endings of a story you wrote: **storyEndings**.
- Drawing the reader's progress yourself next to the story: call it with the same `passages` and `start`.
- You do not need it to render a `BranchingStory`; the component does it for you.

## How it works

It walks the story breadth-first from `start`, following every choice's `to`. It remembers the passages it has seen, so
loops (a choice that leads back) cannot run forever, and it skips ids that do not exist in `passages`. A reachable
passage with no `choices` (missing or empty) is an ending and is added to the result. The order is the reading order of
the walk, not the order of the keys in `passages`. Passages that no path reaches are not reported.

## Parameters

- `passages` — the story's passages, an object keyed by id (the same value you give `BranchingStory`).
- `start` — the id to walk from.

## Returns

A `string[]` of ending ids; empty when the start does not exist or nothing ends.

## Example

```tsx
import { storyEndings, type StoryPassage } from "march/landing";

const passages: Record<string, StoryPassage> = {
  intro: { body: "Door or window?", choices: [{ label: "Door", to: "hall" }, { label: "Window", to: "garden" }] },
  hall: { body: "A long hall.", choices: [{ label: "Back", to: "intro" }, { label: "Onward", to: "treasure" }] },
  garden: { body: "A quiet garden.", ending: "Peace" },
  treasure: { body: "Gold!", ending: "Riches" },
  attic: { body: "Nobody comes here.", ending: "Forgotten" },
};

// "attic" is unreachable from "intro", so it is not counted
console.log(storyEndings(passages, "intro")); // ["garden", "treasure"]
```

## Common mistakes

- Expecting ending ids to include passages that no choice leads to: only reachable ones count.
- Using the result as a total of passages: it contains endings only.
- Calling it on every render of your own UI: it walks the whole story; compute it once.
