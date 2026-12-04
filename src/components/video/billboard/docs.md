# Billboard

The hero at the top of a browse screen. The cover fills it with a slow Ken Burns zoom; gradients at the bottom and the
start keep the text readable: the title logo (or the name in a display font), a three-line synopsis, Play and a glass
More info. Once the billboard is on screen the muted trailer starts after a moment (1.2 s); while it plays the
synopsis fades out and the title settles smaller. When it ends (or fails) the cover cross-fades back, the synopsis
returns and a replay button takes the mute button's place. The trailer pauses off-screen and never runs with reduced
motion or save-data. The age rating sits on a soft bar at the end side.

```tsx
<Billboard title={{ ...featured, trailer: "/trailers/paper-moons.mp4" }} onPlay={watch}
  onInfo={(item, el) => openDetail(item, el)} />
```

The trailer is an Overlay video layer. VideoBackground is not used: it loops and brings its own tint and pause
button, with no end, mute or replay.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `title` | `VideoTitle & { trailer? }` | — | cover, logo, synopsis, rating, trailer |
| `autoplay` | boolean | `true` | start the muted trailer when visible |
| `delay` | ms | 1200 | before the trailer starts |
| `muted` | boolean | `true` | start without sound |
| `logo`, `synopsis`, `rating`, `mute`, `play`, `info` | boolean | `true` | parts on / off |
| `lines` | number | 3 | synopsis lines |
| `height` | CSS length or `"56.25%"` | `"70vh"` | a percentage is an aspect of the width |
| `onPlay`, `onInfo(title, el)`, `onTrailer(playing)` | handlers | — | |
| `motion` | full, zoom, rise, `false` | full | Ken Burns zoom and the text rise; reduced motion: none |
| `labels` | `{ play, info, mute, replay }` | `t` texts | |
| `class` | class | — | parts: `m-bb-stage`, `m-bb-cover`, `m-bb-trailer`, `m-bb-shade`, `m-bb-content`, `m-bb-title`, `m-bb-logo`, `m-bb-synopsis`, `m-bb-buttons`, `m-bb-play`, `m-bb-info`, `m-bb-side`, `m-bb-sound`, `m-bb-ratingbar` |

## Accessibility

A `section` named by the title; the title is a heading (the logo image carries the name as `alt`). Play and More info
are real buttons; the sound button is a toggle (`aria-pressed`, "Mute"), after the end it becomes "Replay". The trailer
is muted, decorative and pauses off-screen; with reduced motion or save-data it never starts (WCAG 2.2.2). RTL: the
gradients, the rating bar and the text side mirror.
