`LedBoard` is an animated LED sign, the kind you see over a shop door or at a stadium. In its simplest form it shows a
`text`: short text stands centered, long text scrolls across. Give it `scenes` instead and it becomes a little show
that plays one scene after another: text, pixel emoji, eyes with a mouth, pixel art, a live clock, a countdown, a
score whose changed digits roll, a news ticker, audio bars. Scenes change with a wipe, dissolve, pixel rain or iris.
It is built from the other LED parts (LedMatrix for the screen, the PixelFont text engine, PixelSprite drawings and
LedEyes faces), so all LED look props work on it.

## When to use

- Moving or changing LED content (welcome messages, announcements, a scoreboard, a countdown banner): **LedBoard**.
- One still label: **PixelFont** (lighter, no clock running). A single emoji: **PixelSprite**. Eyes only: **LedEyes**.
- Real notifications, prices or anything people must read reliably: normal text, `Toast` or `Banner`. Use the board
  as an extra, eye-catching layer, not the only place information lives.

## How it works

The board keeps its own time on the motion engine's clock. It runs only while `playing` is not false, the board is on
screen, it is not paused from the keyboard and (with `pauseOnHover`) not hovered; global motion speed and pause apply.
On every tick the current scene draws itself into a frame that an LedMatrix paints (changed LEDs only).

- **Scene length.** Text that fits stands centered for `duration`, else `2 × pause` (at least 2.4 s). Text that does
  not fit scrolls in `direction` at `speed` LEDs per second until it has fully passed. Other defaults: eyes 3.2 s,
  emoji / pixels 2.6 s, clock, countdown and score 5 s, bars 6 s. Then the next scene starts with its transition;
  after the last one the board starts again, or stays on it with `loop={false}`.
- **Size.** Text and art are drawn at `scale` (each font pixel becomes a scale × scale block; "auto" = rows ÷ 8, at
  most 3). Standing text that is too wide drops to a smaller scale. Emoji and pixel art grow to the largest whole
  scale that fits and bounce once on arrival.
- **Live data.** A scene's `text`, `score` and `ticker` may be functions; they are read while the scene plays. A text
  given as a function always stands (it never scrolls), and when its value changes the changed columns roll: old
  digits leave upward, new ones come in from below. Clocks and scores roll the same way.
- **Restarts.** A new `scenes` list, new `text`, or a change of any layout prop (`cols`, `rows`, `font`, `scale`,
  `speed`, `effect`, `ink`…) restarts the current scene with the new settings.
- **Reduced motion** (or `motion={false}`): text is split into pages that fit and shown one by one, without
  scrolling, blink, wave, roll or transitions; scenes still follow one another.
- A `bars` scene loads `march/audio` only when such a scene exists, and stops using the source when removed.
- DOM: `<div class="m-led-board" role="region" tabindex="0">` holding the LedMatrix (an image named by the current
  scene) and a visually hidden live region.

## Props

- `text` — text to show, `:heart:` for emoji; the same as `scenes={[{ text }]}`. Ignored when `scenes` has items.
- `scenes` — the scenes, played in order (see below).
- `cols` / `rows` — LEDs across / down. Default 64 × 16 (minimum 4 × 5).
- `direction` — where long text moves: `"left"` (default), `"right"`, `"up"`, `"down"` (up / down wrap the text into
  lines that travel vertically).
- `speed` — scroll speed in LEDs per second. Default 30.
- `pause` — hold time in ms: standing text lasts `2 × pause` (min 2400); typed, paged and vertical text hold at the end.
  Default 1400.
- `effect` — `"none"` (default), `"typewriter"` (letters appear one by one with a caret), `"blink"`, `"wave"` (letters
  bob), `"rainbow"` (colors cycle across).
- `font` — `"5x7"` (default) or `"8x8"`. `spacing` — LEDs between letters (default 1).
- `scale` — 1–4 or `"auto"` (default; 2 on 16 rows).
- `ink` — text color (`"#ff8a00"`); default the screen color.
- `transition` — `"wipe"` (default, with a bright edge), `"cut"`, `"dissolve"`, `"rain"`, `"iris"`.
  `transitionDuration` — ms, default 650.
- `loop` — start again after the last scene (default `true`).
- `playing` — `false` holds the current picture. `pauseOnHover` — hold while the pointer is over the board.
- `alive` — eye scenes blink and glance (default `true`). `follow` — eye scenes follow the pointer.
- `label` — the board's accessible name (default "LED board"). `live` — `"polite"` (default) or `"off"`.
- `motion` — `false` / `"none"`: pages instead of scrolling, no effects or transitions.
- `onScene` — `(index, scene) => void`, called each time a scene starts (also the first one).
- `class`, and the LED look: `shape`, `gap`, `roundness`, `bloom`, `ghost`, `scanlines`, `color`, `panel`, `pitch`.

**Scenes.** Each scene object sets one kind: `text` (string, number or function), `emoji` (a sprite name or object),
`eye` (an LedEyes expression, optionally with `mouth`), `pixels` (art rows, with `palette`), `clock` (`true` shows
HH:mm:ss, or HH:mm when it does not fit; or `"HH:mm"` / `"HH:mm:ss"`), `countdown` (a Date, ms or date string; shows
`mm:ss`, `h:mm:ss` or `3d 04:12` for days (the day unit is translated: `3g` in Turkish), then `done`, default "00:00"), `score` (`[home, away]` or a function, with
optional `teams`), `ticker` (a list of items joined with " • " that scrolls), `bars` (an audio source: `"mic"`,
`"demo"`, a media element or a march/audio source). Per-scene options: `duration`, `direction`, `speed`, `effect`,
`transition` (into this scene), `ink`, `label` (what a screen reader hears).

## Events

`onScene(index, scene)` fires when a scene starts, by time or by the arrow keys. Use it to sync other UI (a caption,
dots under the board).

## Example

```tsx
import { LedBoard } from "march/led";
import { Button } from "march/ui";

function MatchBoard() {
  let $home = 0, $away = 0;
  // scenes are made once; live values are functions read while the scene plays
  const scenes = [
    { text: "DERBİ GÜNÜ :fire:", effect: "wave" as const },
    { score: () => [$home, $away] as [number, number], teams: ["EV", "DEP"] as [string, string], duration: 8000 },
    { eye: "happy" as const, mouth: "grin" as const },
    { countdown: "2027-01-01T00:00", done: "MUTLU YILLAR", label: "Countdown to the new year" },
    { clock: true },
  ];
  return <div>
    <LedBoard scenes={scenes} transition="rain" color="amber" pauseOnHover label="Stadium board" />
    <Button on:click={() => { $home++; }}>Goal home</Button>
    <Button on:click={() => { $away++; }}>Goal away</Button>
  </div>;
}
```

## Accessibility and keyboard

- The board is a focusable region (`aria-roledescription="LED board"`, named by `label`). **Space** or **Enter**
  pauses and resumes (a small pause mark appears); **←** / **→** go to the previous / next scene (mirrored on
  right-to-left pages).
- A polite live region says each scene's text once when the scene starts (`:emoji:` tokens read as names, eyes as
  words like "Happy eyes"); a running clock is not re-read every second. Set `live="off"` for a decorative board, and
  give scenes a `label` when their text alone is unclear.
- Moving content can be stopped (WCAG 2.2.2) through the keyboard, `playing` and `pauseOnHover`, and it stops moving
  under the reduced-motion setting.

## Common mistakes

- Reading signals directly in the `scenes` array (`{ score: [$home, $away] }`): the whole list is rebuilt on every
  change and the scene restarts. Put live values in functions: `{ score: () => [$home, $away] }`.
- Passing `text={() => …}` and expecting a long text to scroll: function text always stands. Pass the value
  (`text={$msg}`) for scrolling text that restarts when it changes.
- Giving `scenes` and `text` together: `text` is ignored while `scenes` has items.
- Expecting `onScene` to fire only on automatic changes: it also fires on the first scene and on arrow-key steps.
