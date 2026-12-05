# TerminalDemo

A terminal that types its own commands and prints their output: for a landing page, an install guide or a tutorial.
It starts when it comes into view, can loop, pause and replay, and copies the commands. Output takes ANSI colours and
`[ok]` / `[warn]` / `[err]` / `[info]` tags (the Terminal component's colours and parser). For a terminal people type
into, use `Terminal` (march/ui).

```tsx
import { TerminalDemo } from "march/text";

<TerminalDemo title="~/projeler — zsh" loop steps={[
  { cmd: "npx march create my-app" },
  { out: ["Creating my-app…", "[ok] 12 files, ready in 1.4 s"] },
  { cmd: "cd my-app && npx march dev" },
  { out: "\x1b[32m➜\x1b[39m Local: http://localhost:5173", wait: 1600 },
]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `steps` | `{ cmd, out, wait, prompt }[]` | | `out`: a line, lines (`\n`) or a list |
| `prompt` | `string` | `$` | before each command |
| `title` | `string` | | the window bar's title |
| `speed` | ms per character | `42` | typing |
| `lineDelay` | ms | `70` | between output lines |
| `stepDelay` | ms | `450` | after each step (`wait` per step) |
| `autoplay` | `visible` · `mount` · `false` | `visible` | `false`: press play |
| `loop` | `boolean` / ms | `false` | start again after a hold (2400 ms) |
| `controls` | `boolean` | `true` | play / pause, replay |
| `copy` | `boolean` | `true` | copy the commands |
| `chrome` | `boolean` | `true` | the window bar's three dots |
| `height` | px | grows | a fixed height that scrolls to the end |
| `onDone` | `() => void` | | after each run |
| `labels` | `{ region, play, pause, replay, copy }` | translated | every text |
| `motion` | `boolean` | `true` | `false`: the whole session at once |
| `class` | | | |

## Accessibility

The demo is a named group. The typing is `aria-hidden`; screen readers get the whole session as text (a visually
hidden copy, colours removed), so nothing is announced letter by letter. The buttons are named (Play / Pause, Replay,
Copy commands). With reduced motion or `motion={false}` the whole session shows at once and the caret stops blinking.
All timing runs on the motion engine, so "pause all" and the global speed reach it.

## Composed of

IconButton (play / pause, replay), CopyButton (commands); the Terminal component's palette (`terminal.css`) and ANSI
parser (`renderLine`); `animateValue` on the motion engine.
