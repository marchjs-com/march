`TimedComments` shows comments pinned to moments of a track. Avatars sit at their times along the track, above a waveform; hover or focus shows the comment in a bubble; while the track plays, the comment at the current time pops up by itself; a press seeks there. Comments that are too close to tell apart gather into one pin with a count and open as a list. Arrow keys move between pins, and a field adds a comment at the moment you started typing.

## When to use

- Audio or video with social comments at moments ("the solo at 2:10").
- Review and feedback on a recording, where each remark belongs to a time.
- General comments without time: use a normal comments list.

## How it works

Pass `comments` (a list of `{ time, text, name, avatar?, color?, id? }`) and a `player`, or `time` and `duration` with `onSeek`. The track under the pins is a `Seekbar`; give a `waveform` slot, or `peaks`, which are drawn as simple bars until a real `Waveform` is given. Pins that would overlap are grouped by `clusterComments()` using the real track width. `onAdd(text, at)` receives a new comment and `me` is the person writing it; you decide how to store it. `labels` changes the texts.

## Props

- `comments` (required): The comments.
- `player`: The player to read and seek (march/av).
- `time`: Current time without a player (seconds).
- `duration`: Length without a player (seconds).
- `playing`: Without a player: playing, so comments pop up.
- `onSeek`: Called with the time to go to (a pin, the track).
- `waveform`: A waveform node, or `(width) => node` (Seekbar's slot).
- `peaks`: Peaks 0–1 drawn as bars when there is no `waveform` (default the item's).
- `onAdd`: Called with a new comment's text and time; shows the field.
- `add`: The field (default: when `onAdd` is given).
- `me`: You, beside the field: `{ name, avatar }`.
- `popup`: The comment at the current time pops up while playing (default true).
- `popupMs`: How long a popped comment stays (ms, default 3500).
- `cluster`: Pins closer than this (px) gather into one (default 28; 0 = never).
- `announce`: Read popped comments aloud (polite live region; default false).
- `size`: Track and avatar size: sm, md (default), lg.
- `format`: Clock text `(seconds) => "1:23"`.
- `renderComment`: Your own bubble content for a comment.
- `motion`: Bubbles pop and pins bounce; false (or reduced motion) shows them still.
- `labels`: Own texts.
- `class`: Extra classes on the root.

## Example

```tsx
import { TimedComments } from "march/player";

let $comments = [
  { id: "1", time: 130, text: "The solo!", name: "Ada" },
  { id: "2", time: 131, text: "Goosebumps", name: "Mert" },
];

export const Comments = (p: { player: any }) => (
  <TimedComments
    player={p.player} comments={() => $comments} me={{ name: "Ece" }}
    onAdd={(text, at) => ($comments = [...$comments, { id: String(Date.now()), time: at, text, name: "Ece" }])}
  />
);
```

## Common mistakes

- Adding the comment to your list only after `onAdd` returns from the server and forgetting the optimistic update: people think nothing happened. Add it at once and fix later.
- Giving `comments` unsorted and unique-less: pins and keys use `id` when it exists; give each comment an `id`.
