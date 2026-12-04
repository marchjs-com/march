# VideoViewer

The program monitor of an editor: a march/studio project drawn at the playhead on a cinematic, letterboxed stage
(16:9, 9:16, 1:1… from the project or `aspect`), with safe-area and thirds guides, a timecode overlay and glass
transport controls: play / pause, frame step, J/K/L shuttle, loop, start / end, proxy / full quality, zoom fit / 100 %
and fullscreen. Frames come from `march/studio/render`; effects run only through the `effects` you pass.

```tsx
const s = studio(project), tp = transport({ duration: () => s.duration() })
<VideoViewer studio={s} transport={tp} effects={vfxEffects()} aspect="9:16" overlay={(api) => <TrackingBoxes api={api} />} />
<MediaTimeline studio={s} transport={tp} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `studio` | `Studio` | (required) | the editing session shown |
| `transport` | `Transport` | its own | play clock, shared with MediaTimeline |
| `effects` | `(frame, chain, target, time) => void` | | effect runner (`vfxEffects()` of march/studio/vfx); absent: effects skipped |
| `aspect` | `number` / `"16:9"`… | the project's | stage aspect (the project is letterboxed into it) |
| `proxy` / `onProxyChange` | `boolean` | `true` | proxy playback or full quality |
| `guideMode` / `onGuideModeChange` | `"none"` · `"safe"` · `"thirds"` · `"both"` | `"none"` | guides shown |
| `scale` / `onScaleChange` | `"fit"` · `1` | `"fit"` | fit the stage or 100 % (scrolls) |
| `controls` | `boolean` / node / `(api) => node` | `true` | the control bar, off, or your own |
| `timecode`, `guides`, `quality`, `zoom`, `loop`, `fullscreen` | `boolean` | `true` | parts on / off |
| `overlay` | node / `(api) => node` | | drawn above the picture, in the frame's box |
| `idle` | `number` (ms) | `2600` | controls fade after this long without a pointer move while playing (0: never) |
| `background` | colour | black | behind the picture |
| `pool` | `number` | `8` | video elements the renderer keeps |
| `onReady` | `(api) => void` | | `{ renderer, transport, canvas, drawAt, seek, step, toggle, fps, root }` |
| `labels` | object | translated | `region`, `picture`, `controls`, `play`, `pause`, `start`, `end`, `stepBack`, `stepForward`, `loop`, `guides`, `proxy`, `fit`, `actual`, `fullscreen`, `exitFullscreen`, `rate(r)`, `nudge(frames, fps)`, `spoken(t, fps)` |
| `motion` | `false` · `"none"` · preset | | no icon morph, nudge or control fades |
| `class` | class value | | |

## Accessibility

A `region` named "Program monitor", focusable, with `aria-keyshortcuts`: Space or K plays / pauses (K also stops a
shuttle), J and L shuttle backwards / forwards (pressed again: faster), Left / Right step one frame (mirrored in
right-to-left pages; Shift: one second), Home / End jump to the ends, F toggles fullscreen. The picture is an `img`
named after the project. Every control is an IconButton with a name; toggles (loop, guides, quality, fullscreen) carry
`aria-pressed`. A polite live region speaks the timecode after a seek or a step settles, and at most every 5 s while
playing. Reduced motion (or `motion={false}`): no icon morph, no step nudge, no control fade transitions.

## Composed of

IconButton (every control). The picture: `renderer` from march/studio/render.
