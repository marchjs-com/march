# ResumePrompt

The choice a streaming player offers before playback when the viewer stopped part-way: **Resume from 12:34** or
**Start over**. A glass panel over the poster shows the title and how far they got (a thin accent bar and
"12:34 of 43:00"); focus goes to Resume. It rises in on the motion engine.

```tsx
<ResumePrompt open={$ask} position={754} duration={2580} title="The Lighthouse" image="/poster.jpg"
  onResume={(s) => { player.seek(s); player.play(); $ask.set(false); }} onRestart={() => { player.seek(0); player.play(); $ask.set(false); }} />
```

Put it inside the player's positioned box (it fills it). Times are written with `formatDuration`.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `position` | seconds | — | where the viewer stopped |
| `duration` | seconds | — | the bar needs it |
| `open` | accessor | — | shown |
| `onResume` | `(position) => void` | — | Resume |
| `onRestart` | `() => void` | — | Start over |
| `image` | URL | — | the poster behind |
| `title` | string | — | above the choices; names the group |
| `progress` | boolean | `true` | the watched bar and times |
| `labels` | `{ resume(time), restart, watched(time, total) }` | `t` texts | every text |
| `motion` | rise, fade, `false` | rise | the entrance; reduced motion: none |
| `class` | class | — | parts: `m-resume-veil`, `m-resume-img`, `m-resume-panel`, `m-resume-title`, `m-resume-bar`, `m-resume-time`, `m-resume-go`, `m-resume-restart` |

## Accessibility

A group named by the title (or "Resume playback"); focus moves to Resume when it opens. The bar is a progressbar named
"Watched" whose value text is "12:34 of 43:00"; the visible time line is hidden from screen readers (it repeats it).
