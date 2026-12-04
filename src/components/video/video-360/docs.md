# Video360

A 360° equirectangular video (or still picture) to look around in. Drag to look, wheel or pinch to zoom (field of
view 30–100°), arrows and + / − on the keyboard. An optional slow auto-rotation runs until the first touch (never under
reduced motion). The bar has play / pause and sound for a video, a reset view button and a small compass that shows
where you look (a press faces forward); `gyro` adds a button that looks with the device's motion, asked for only when
that button is tapped, never by itself. Without WebGL it shows the poster and a note.

Heavy (WebGL and the motion engine): it is not in the `march/video` barrel. Import it from its own entry, ideally
behind `lazy()`:

```tsx
const Video360 = lazy(() => import("march/components/video/video-360"), { pick: "Video360", when: "visible", height: "24rem" });
<Video360 src="/tour.mp4" poster="/tour.jpg" bind:yaw={$yaw} autoRotate={4} gyro />
<Video360 image="/plaza.jpg" fov={90} controls={false} />
```

It draws with one fragment shader on a full-screen quad (each pixel's ray looked up on the sphere) through the motion
engine's `webgl` target: one redraw on the next frame when the view changes, every frame on the shared clock while the
video plays. Video and picture must be same-origin or served with CORS (WebGL cannot read other pictures). No `eval`;
the shaders are plain strings.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` | URL | — | equirectangular video (2:1) |
| `image` | URL | — | a still instead of a video |
| `poster` | URL | — | while loading and without WebGL |
| `yaw` | degrees (`bind:yaw`) | 0 | left / right, −180…180 |
| `pitch` | degrees (`bind:pitch`) | 0 | up / down, −85…85 |
| `fov` | degrees (`bind:fov`) | 75 | zoom, 30–100 |
| `autoRotate` | degrees per second | 0 | until the first touch |
| `controls` | boolean | `true` | the bar |
| `compass` | boolean | `true` | the compass button |
| `keyboard` | boolean | `true` | arrows, + / −, Home, Space |
| `gyro` | boolean | `false` | the device-motion button (only where the browser has it) |
| `autoplay` | boolean | `false` | muted; not under reduced motion |
| `muted` | boolean | `true` | |
| `loop` | boolean | `true` | |
| `onViewChange` | `({ yaw, pitch, fov }) => void` | — | while the view changes |
| `motion` | `"smooth"` or `false` | `"smooth"` | the animated reset, the auto-rotation |
| `labels` | object | `t` texts | `viewer`, `play`, `pause`, `mute`, `unmute`, `reset`, `gyro`, `gyroOff`, `loading`, `noWebgl`, `compass(yaw)` |
| `class` | class | — | parts: `m-v360-view`, `-canvas`, `-loading`, `-spinner`, `-fallback`, `-poster`, `-note`, `-bigplay`, `-bar`, `-play`, `-mute`, `-gyro`, `-reset`, `-compass`, `-needle` |

## Keyboard

← → look left / right, ↑ ↓ up / down (Shift: 15° steps) · + / − zoom · Home: reset view · Space / K: play / pause.

## Accessibility

The view is a focusable `application` with the role description "360° viewer" and a name ("360° video"); Spinner says
"Loading 360° view" while the picture loads. Every bar button has a name; play, sound and gyro have `aria-pressed`; the
compass's name says the heading ("Facing 30°, face forward"). Looking is physical, so it does not mirror in RTL; the
bar does.
