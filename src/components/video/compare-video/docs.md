# CompareVideo

Two videos played in step, to compare a before and an after (a colour grade, a denoise, an edit, a model's output).
Three looks: `split` puts a BeforeAfter divider over the two videos stacked, `side` shows them side by side (stacked on
a narrow screen), `toggle` shows one at a time and an A/B button swaps them with a cross-fade. With `sync` (default) the
second video follows the first: play, pause, playback rate and seeks, and a drift over 0.15 s is put right. One bar
plays / pauses both and scrubs them (Slider); `modeSwitch` adds a Segmented to change the look.

```tsx
<CompareVideo before={{ src: "raw.mp4", label: "Raw" }} after={{ src: "graded.mp4", label: "Graded" }} bind:position={$p} />
<CompareVideo before={a} after={b} bind:mode={$mode} modeSwitch ratio="4 / 3" orientation="vertical" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `before`, `after` | `{ src, poster, label }` | — | the first leads when synced |
| `mode` | `split`, `side`, `toggle` (`bind:mode`) | `split` | the look |
| `position` | 0–100 (`bind:position`) | 50 | the divider in split |
| `sync` | boolean | `true` | the second follows the first |
| `controls` | boolean | `true` | play / pause, scrubber, time |
| `modeSwitch` | boolean | `false` | the Segmented mode switch |
| `badges` | boolean | `true` | the corner labels |
| `orientation` | `horizontal`, `vertical` | `horizontal` | split: the divider moves across or down |
| `ratio` | CSS aspect ratio | `"16 / 9"` | of each video |
| `loop` | boolean | `true` | |
| `autoplay` | boolean | `false` | muted, when shown |
| `onPlayingChange` | `(playing) => void` | — | |
| `motion` | `"fade"` or `false` | `"fade"` | the divider's first sway, the A/B cross-fade |
| `labels` | object | `t` texts | `group`, `before`, `after`, `play`, `pause`, `seek`, `mode`, `split`, `side`, `toggle`, `swap(showing)` |
| `class` | class | — | parts: `m-cv-stage`, `-pane`, `-video`, `-split`, `-side`, `-toggle`, `-badge`, `-bar`, `-play`, `-seek`, `-time`, `-swap`, `-mode` |

## Keyboard

Space / K: play / pause both · T: swap A/B (toggle) · the divider: arrows, Shift ×10, Home / End (BeforeAfter) · the
scrubber: arrows (Slider).

## Accessibility

A `group` named "Compare videos". The divider is a slider with its own value text ("40% before, 60% after"), the
scrubber a range with the time as value text, play / pause and A/B have `aria-pressed`, the A/B button says which video
shows. The videos are muted and decorative to screen readers. RTL: the divider and the labels mirror.
