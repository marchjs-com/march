# SkipButton

The "Skip intro" pill of a streaming player. Give it the player (march/av `MediaPlayer`) and the ranges from your
data; it appears while the time is inside a range, a thin accent fill shows how much of that range is left, and a press
seeks to the range's end. It slides in on the motion engine once per range (not on every time tick).

```tsx
<SkipButton player={player} ranges={[{ start: 5, end: 62, kind: "intro" }, { start: 1290, end: 1340, kind: "credits" }]} />
```

Inside a `VideoPlayer` / `StreamPlayer` it sits in the overlay layer; put it in any positioned box otherwise. Without a
player give `time` (an accessor) and `onSkip`.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `player` | `MediaPlayer` | — | its time shows the button; a press seeks |
| `time` | accessor | — | the time without a player |
| `ranges` | `{ start, end, kind, label }[]` | — | `kind`: intro, recap, credits, ad, custom |
| `hide` | kinds | — | kinds that never show a button (`["credits"]` when UpNext takes over) |
| `onSkip` | `(range) => void` | — | after the seek |
| `fill` | boolean | `true` | the time-left fill |
| `icon` | icon or `false` | skip arrows | after the text |
| `placement` | bottom-end, bottom-start, top-end, top-start, inline | bottom-end | in a positioned parent |
| `motion` | slide, fade, pop, `false` | slide | the entrance; reduced motion: none |
| `look` | glass, solid | glass | frosted over video or the accent button |
| `labels` | `{ intro, recap, credits, ad, custom }` | `t` texts | a range's own `label` wins |
| `class` | class | — | parts: `m-skip-btn`, `m-skip-fill`, `m-skip-text`, `m-skip-icon` |

## Accessibility

A real button whose name is its text ("Skip intro"); it appears in the tab order only while a range is running, so
keyboard users reach it the same moment it is shown. RTL: the placement and the fill direction mirror.
