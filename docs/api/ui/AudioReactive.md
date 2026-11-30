`AudioReactive` is a wrapper element that makes whatever you put inside it move with a sound: an avatar ring that
swells while someone talks in a call, a play button that pulses with the song, a logo that jumps on the bass. It does
not draw anything itself. On every reading of its `source` it writes five CSS custom properties on its own element,
each a number from 0 to 1: `--m-level` (overall loudness), `--m-bass`, `--m-mid`, `--m-treble` and `--m-peak` (the
loudest moment since the last frame, unsmoothed). Your CSS reads those variables, or one of four ready effects does it
for you: `pulse`, `glow`, `ring` and `bounce`.

## When to use

- Something on the page should react to live audio with a simple, cheap movement: **AudioReactive**.
- You want to *show* the sound as a picture (a trace, frequency bars, needles, a history): use **Oscilloscope**,
  **Spectrum**, **StereoVu**, **LoudnessGraph** or **Waveform** instead; they draw on a canvas.
- The value you want to follow is not audio at all (CPU load, upload progress): AudioReactive still works, because a
  number accessor 0–1 is a valid source (`source={() => $load / 100}`).

## How it works

The component runs once and returns one element (`<div>` unless `as` says otherwise) with the class `m-ar`. The
`source` prop goes through march/audio: an `AudioSource` you made with `audioSource(…)` is used as it is; anything
else (a number accessor, an `<audio>` element, a `MediaStream`, `"mic"`, `"demo"`) is turned into a source that is
stopped when the wrapper goes away. A different `source` later replaces the first one.

- The source only delivers readings while the wrapper is on screen (`source.use(el)`): off screen, nothing is
  computed. Under reduced motion the source reads twice a second instead of every frame.
- Each reading is multiplied by `gain`, clamped to 1, then smoothed: a rise is applied at once, a fall is eased by
  `smoothing` (0 = no extra smoothing). `--m-peak` is never smoothed so it stays sharp.
- The variables are written in the motion clock's write phase (batched with other DOM writes), and only when the
  three-decimal text actually changed. Before the first reading all of them are `0.000`, so your CSS works at once.
- `onLevel` is called after each reading with the values that were written.
- A source this component makes itself (from a number, `"mic"`, `"demo"`, an element or a stream) starts on the page's
  first gesture, at once when the page already had one; a number starts straight away. An `AudioSource` you pass is
  yours to start (`await source.start()`, from a click for the microphone).

## Props

- `source` (required) — what it listens to: an `AudioSource`, `"mic"`, `"demo"`, an `HTMLMediaElement`, a
  `MediaStream`, an `AudioNode`, or a number / number accessor 0–1.
- `as` — the element's tag. Default `"div"`. A `span` wrapper is laid out `inline-flex`.
- `gain` — multiplies every reading before clamping to 1. Default `1`; use 1.5–3 for quiet microphones.
- `smoothing` — extra easing of the fall, `0` (default) to `0.99`.
- `vars` — which variables are written. A list (`["level", "bass"]`) writes only those under the default names; an
  object renames or drops them (`{ level: "--talk", peak: false }`; a name without `--` gets it added). Default: all
  five as `--m-level` … `--m-peak`. The ready effects read the default names, so renaming `level` silences `pulse`.
- `effect` — `"pulse"` (scales up to 12 % with the level), `"glow"` (a soft light around it), `"ring"` (a growing
  ring, made for round avatars; it also rounds the wrapper), `"bounce"` (moves up on the bass); one or a list.
  Accepts a signal; `false` / `null` for none.
- `color` — theme colour token of the glow and the ring (`"brand-green"`, `"success"`). Default the accent.
- `intensity` — strength of the effects, clamped to 0–2. Default `1`. Written as `--m-ar-k`.
- `motion` — `false` keeps every variable at 0 (nothing moves) while the source keeps reading.
- `onLevel` — `(levels) => void` with `{ level, bass, mid, treble, peak }` after each reading.
- `class` — extra classes. Any other attribute (`role`, `aria-label`, `id`, `data-*`, `style`) goes to the element; the
  component adds its own variable (`--m-ar-k`) to your `style` instead of replacing it.

## Example

```tsx
import { AudioReactive, Avatar, Button } from "march/ui";
import { audioSource } from "march/audio";

function Speaker(props: { stream: MediaStream; name: string }) {
  // a source made here is ours to start; a MediaStream needs no permission
  const voice = audioSource(props.stream);
  void voice.start();
  return <AudioReactive source={voice} effect="ring" color="brand-green" gain={2}>
    <Avatar name={props.name} />
  </AudioReactive>;
}

function MicCheck() {
  const mic = audioSource("mic");
  let $on = false;
  return <div>
    {/* the microphone asks for permission, so start it from a click */}
    <Button on:click={async () => { await mic.start(); $on = mic.active(); }}>Test microphone</Button>
    {/* own CSS reads the renamed variable: .talk { opacity: calc(.3 + var(--talk) * .7) } */}
    <AudioReactive source={mic} vars={{ level: "--talk", peak: false }} class="talk">
      {$on ? "Listening" : "Off"}
    </AudioReactive>
  </div>;
}
```

## Accessibility and keyboard

The wrapper adds no role and takes no focus; it is decoration. If the movement carries meaning ("Ada is speaking"),
say it in text near it or give the wrapper a `role` and `aria-label`. Under reduced motion the `pulse` and `bounce`
effects stop changing size and position; `glow` and `ring` still follow the sound, at two readings a second.

## Common mistakes

- Passing `"mic"` and expecting the microphone prompt on page load: the source starts on the page's first gesture, so the
  prompt appears after the first click or key press. To choose the moment, make the source with `audioSource("mic")` and
  call `start()` from a click.
- Renaming `level` or `bass` in `vars` and keeping `effect`: the effects read `--m-level` / `--m-bass` / `--m-peak`.
- Putting the variables to use on an element outside the wrapper: custom properties inherit downwards only.
- Animating layout properties (`width`, `top`) from the variables: use `scale`, `translate`, `opacity`, shadows.
