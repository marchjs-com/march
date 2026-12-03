`Playlist` is the queue of a music or podcast player. Each row shows the cover, title, artist and length; the playing row has moving equalizer bars and a thin progress line with the A-B loop markers. Rows can be reordered by dragging a grip (or with Alt and the arrows), and removed by swiping on touch or with Delete (an Undo toast follows).

## When to use

- The "up next" list of an `AudioPlayer`, a podcast app or a video series.
- A list that also needs shuffle, repeat, sleep timer or crossfade controls.
- A static list of links: use a plain list; this is a queue that plays.

## How it works

It reads and writes a queue from `march/av` (or the `items` you give). The header holds shuffle, repeat off, all or one, the A-B loop, spaced repeat (each item or each caption line, n times), a sleep timer, crossfade and gapless; `controls` chooses which. Rows are split into "Up next" and a collapsed "Played" section; long sections are virtualised so a thousand rows stay fast. `itemTitle()` is the title of a row (the title or the file name). `row` and `icons` customise a row, and `api` exposes methods to your code.

## Props

- `queue`: The queue to show and drive (march/av `queue()`).
- `player`: The player: progress line, equalizer, A-B loop, sleep timer, crossfade, gapless, play on Enter.
- `items`: A plain list instead of a queue; `bind:items` writes reorders and removals back.
- `index`: Index of the playing item in a plain list; `bind:index`.
- `playing`: Plain list without a player: the current item plays (equalizer moves).
- `shuffle`: Shuffle in a plain list (`bind:shuffle`; with a queue the queue's).
- `repeat`: Repeat mode in a plain list (`bind:repeat`; with a queue the queue's).
- `crossfade`: Crossfade length in seconds, 0 = off (`bind:crossfade`); needs a queue and a mediaPlayer().
- `curve`: Shape of the crossfade: linear, equal-power (default), s-curve, exp (`bind:curve`).
- `gapless`: Gapless playback (`bind:gapless`; crossfade wins when both are on).
- `repeatEach`: Spaced repeat: each item plays this many times before the next (1 = off; `bind:repeatEach`).
- `cues`: Lines (captions / lyrics cues) for "each line n×" (march/av repeatEach).
- `repeatCount`: How many times each cue line plays (1 = off; `bind:repeatCount`).
- `repeatGap`: Pause between line repeats in seconds.
- `repeatOptions`: Choices of the spaced repeat menu (default 2, 3, 5).
- `sleepOptions`: Sleep timer choices in minutes (default 5, 15, 30, 60; "end of track" is always there).
- `crossfadeOptions`: Crossfade choices in seconds (default 0, 3, 6, 12).
- `connect`: Connect the queue to the player (default true): ended → next, repeat, crossfade, gapless. `false` when a player connects it already.
- `controls`: Which header controls show: true (default: every one that can work), false, or a list.
- `sections`: "Up next" and a collapsed "Played" section (default true).
- `playedOpen`: The "Played" section starts open.
- `virtualize`: Virtualize a section longer than this (default 200); `false` never.
- `estimate`: Row height guess for virtualized lists (px, default 60).
- `follow`: Scroll the current row into view when it changes (default true).
- `undo`: The Undo toast after a removal (default true).
- `header`: The header: false, your own node, or `(api) => node`.
- `actions`: Extra controls at the end of the header row.
- `title`: Title of the list (default "Queue"); `false` leaves it out.
- `summary`: The count and total line: false, or `(count, seconds) => node`.
- `row`: Your own row content: `(item, ctx) => node` (drag, keys, swipe and the progress line stay).
- `cover`: The cover thumb: true (default: Avatar with the cover or initials), false, or `(item) => node`.
- `equalizer`: The equalizer bars of the playing row: true (default), false or your own node.
- `progress`: The thin progress line under the playing row (default true).
- `tools`: Row tools: true (default: drag grip and remove), false, or a list ("drag", "remove").
- `swipe`: Swipe a row sideways to remove it on touch (default true).
- `empty`: Shown when the list is empty: your own node, or false (default: an Empty state).
- `labels`: Own texts.
- `icons`: Own icons.
- `motion`: false: no reorder slide, no equalizer motion, no icon turns (reduced motion does the same).
- `onPlay`: Called when a row is played (click, Enter).
- `onRemove`: Called after a row is removed.
- `onReorder`: Called after a row moved (indexes into items).
- `onReady`: Receives the playlist's handle once.
- `readonly`: Read only: no reorder, no remove.
- `disabled`: Nothing can be pressed.
- `class`: Extra classes on the root.

## Example

```tsx
import { Playlist } from "march/player";

const items = [
  { src: "/media/a.mp3", title: "First", artist: "Band", duration: 215 },
  { src: "/media/b.mp3", title: "Second", artist: "Band", duration: 187 },
];

export const Queue = (p: { player: any }) => <Playlist player={p.player} items={items} />;
```

## Common mistakes

- Giving it `items` and a queue that differ: the queue is the source of truth when you pass one.
- Expecting reordering without a queue: reordering writes to a queue; pass `queue`.
- Hiding the Undo toast and then removing by swipe: removed rows cannot be brought back.
