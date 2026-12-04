# TrimMonitor

The trim-mode view of a professional editor. Two pictures side by side: the outgoing clip's last frame (A) and the
incoming clip's first frame (B), each drawn by your `renderSide(side, time, canvas)`. Under each: its timecode, the
signed trim offset and −5 / −1 / +1 / +5 buttons; a roll row between them trims both. Pick the edge by clicking a
picture or with `[` (A), `]` (B), `\` (both = roll); the edge in use is outlined in the accent and the outline glides
between the pictures. The monitor only reports trims (`onTrim({ side, frames })`); the editor applies them with
`rippleTrim` / `roll` from `march/video/pro/trim` and passes the new `aTime`, `bTime` and `offset`.

```tsx
<TrimMonitor renderSide={(side, t, canvas) => renderer.drawClip(side === "a" ? outgoing : incoming, t, canvas)}
  aTime={outgoing.out} bTime={incoming.in} fps={25} offset={$trimmed} bind:side={$side}
  onTrim={({ side, frames }) => apply(side, frames)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `renderSide` | `(side: "a" \| "b", time, canvas) => void \| Promise<void>` | — | draws a side's frame; called again when the time or the size changes |
| `aTime`, `bTime` | seconds | `0` | source times of the two frames |
| `fps` | number | `25` | timecode |
| `offset` | frames | counted by the monitor | trimmed so far, shown signed (`+3`, `−2`) |
| `side` / `bind:side` | `"a" \| "b" \| "roll"` | `"roll"` | the edge in use; a / b ripple |
| `steps` | number[] | `[-5, -1, 1, 5]` | trim buttons |
| `width`, `height` | number | `1920`, `1080` | picture aspect |
| `timecode`, `offsets`, `captions` | boolean | `true` | parts |
| `buttons` | boolean / `("a" \| "b" \| "roll")[]` | `true` | the button rows to keep |
| `modeChip` | boolean / Node | `true` | the Ripple / Roll chip (pressing it toggles roll), or your own |
| `motion` | `false` / `{ nudge, side }` | on | `nudge`: the picture shifts toward the trim; `side`: the highlight glides; each `false` or `(el, opts) => …` |
| `readonly`, `disabled` | boolean | | readonly: no trims (the side can still be picked) |
| `labels` | object | — | `trim`, `a`, `b`, `ripple`, `roll`, `offset`, `buttons`, `step(frames, side)` |

Events: `onTrim({ side, frames })` (+ later, − earlier), `onSideChange(side)`. `signedFrames(n)` formats an offset.

```tsx
<TrimMonitor renderSide={draw} buttons={["roll"]} timecode={false} captions={false} modeChip={false} motion={false}
  labels={{ a: "Out", b: "In", step: (n, side) => `${side} ${n}` }} />
```

## Keyboard

The monitor is one focusable group: `[` A side, `]` B side, `\` roll, Ctrl / ⌘ + ← → trim the edge in use by one frame
(Shift: five). Each picture is a toggle button (Enter / Space picks it).

## Accessibility

Pictures are buttons with `aria-pressed` and the side's name; every trim button says its side and frames (with its key
in the tooltip); the offset of the edge in use is a polite live region. A runs left and B right in every writing
direction, as on a timeline.

## Composed of

IconButton (trim buttons), Toolbar (button rows), Chip (ripple / roll); `play()` and `slidingIndicator` for the nudge
and the gliding highlight; `march/video/pro/timecode` for the timecode.
