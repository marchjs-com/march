`StoryProgress` is the row of thin bars across the top of a story viewer: one bar per story, the ones already seen full,
the coming ones empty, and the current one filling up over a few seconds. When the current bar is full it calls
`onDone`, which is where you move to the next story. Holding a finger on the story (or opening a menu) pauses the fill
where it is. It is a segmented line **Progress** made for photos and videos, so it is drawn light on the media.

## When to use

- A timed sequence of slides the person watches (stories, an onboarding carousel that advances by itself):
  **StoryProgress**.
- The complete story viewer with tapping left / right, holding, swiping down and replies: **StoryViewer**, which draws a
  StoryProgress for you.
- Progress of a task (upload, import) or steps of a form: **Progress** or **Steps**; StoryProgress counts time per
  segment, not work done.

## How it works

`StoryProgress` runs once and returns a line `Progress` with `segments` (class `m-story-progress`, full width of its
container). It is controlled by `index`: you decide which story is current.

- Segments before `index` are full, segments after it are empty, and the segment at `index` fills from 0 to full over
  `duration` ms (default 6000) on the motion engine.
- When that fill completes, `onDone()` is called once. Advance `index` there (or close the viewer after the last story).
- A new fill starts whenever `index`, `count`, `duration` or `run` changes. `run` exists for the case where the index
  stays the same but the content changes: moving from the first story of one person to the first story of the next
  keeps `index={0}`, so pass the story's id as `run` to restart the bar.
- `paused` holds the fill exactly where it is and resumes from there when it turns false.
- The fill is an essential animation: it keeps time even when the user prefers reduced motion (otherwise stories would
  skip at once), while the global motion speed and "pause all" still apply.
- In right-to-left pages the bars fill from the right.

## Props

- `count` (required) — number of segments (stories in this group).
- `index` (required) — the current segment, 0-based.
- `duration` — fill time of the current segment in ms. Default `6000`. Use the video's length for a video story.
- `paused` — `true` holds the fill (finger down, menu open, reply field focused).
- `run` — any value; when it changes, the current fill starts over (the story id).
- `onDone` — `() => void`, called when the current segment is full.
- `label` — `(index, count) => string`, the text screen readers get for the position (index 0-based). Default "Story 2
  of 5" (translated).
- `color` — a theme colour token for the fill. Default: white on the photo.
- `class` — extra classes on the root.

## Example

```tsx
import { StoryProgress, Picture } from "march/ui";

interface Story { id: string; src: string; alt: string; ms?: number }

function StoryFrame(props: { stories: Story[]; close: () => void }) {
  let $i = 0;
  let $hold = false;
  const story = () => props.stories[$i]!;
  const next = () => { if ($i < props.stories.length - 1) $i = $i + 1; else props.close(); };
  return <div class="story" on:pointerdown={() => { $hold = true; }} on:pointerup={() => { $hold = false; }}>
    {/* run={story().id}: a new story restarts the bar even if the index stays the same */}
    <StoryProgress count={props.stories.length} index={$i} run={story().id}
      duration={story().ms ?? 5000} paused={$hold} onDone={next} />
    <Picture src={story().src} alt={story().alt} fit="cover" />
  </div>;
}
```

## Accessibility and keyboard

The root is a `progressbar` named "Stories", with `aria-valuenow` the current index, `aria-valuemax` the count and
`aria-valuetext` the `label` text ("Story 2 of 5"), so the position is read as words rather than numbers. The moving
fill is not announced. It has no keyboard behaviour; give the viewer around it the controls (previous / next / pause
buttons, arrow keys), because a timed advance alone does not suit everyone.

## Common mistakes

- Not changing `index` in `onDone`: the current bar stays full and nothing moves on. StoryProgress never advances by
  itself.
- Moving to another person's stories with the same index and no `run`: the bar does not restart, and `onDone` does not
  fire again for the new story.
- Pausing by setting `duration` to a huge number: that restarts the fill. Use `paused`.
- Expecting a reduced-motion user to get no movement: the fill is essential and still runs; offer a pause control.
