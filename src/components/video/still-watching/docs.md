# StillWatching

The "Are you still watching …?" prompt of a streaming player, shown after a long run of autoplay. It covers the player
with a blurred still of the title, pauses the player when it opens, moves focus to **Continue watching**, and offers
**Exit**. It fades in on the motion engine.

```tsx
<StillWatching player={player} open={$ask} title="The Lighthouse" image="/still.jpg"
  onContinue={() => { $ask.set(false); player.play(); }} onExit={() => navigate("/browse")} />
```

Put it inside the player's positioned box (it fills it). It never plays the player again by itself: resume in
`onContinue` so the app decides (e.g. reset its "episodes in a row" counter).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `player` | `MediaPlayer` | — | paused when the prompt opens |
| `open` | accessor | — | shown |
| `title` | string | — | in the question |
| `image` | URL | — | the blurred still behind |
| `onContinue` | `() => void` | — | Continue or Esc |
| `onExit` | `() => void` | — | Exit |
| `labels` | `{ question(title), continue, exit }` | `t` texts | every text |
| `motion` | fade, zoom, `false` | fade | the entrance; reduced motion: none |
| `class` | class | — | parts: `m-still-veil`, `m-still-img`, `m-still-panel`, `m-still-q`, `m-still-continue`, `m-still-exit` |

## Accessibility

`role="alertdialog"` named by the question, so screen readers announce it when it opens; focus moves to Continue
watching. Esc answers Continue (the gentle choice). The still is decorative (`alt=""`).
