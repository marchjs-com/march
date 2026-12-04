# PianoKeys

A playable piano keyboard. White and black keys with real proportions, note names and computer-key hints, velocity
from where a key is pressed (nearer the front edge is louder), glissando (drag across the keys), several fingers at
once, the computer keyboard (two rows from A, Z / X shift the octave, Space holds the sustain), highlighted notes for
scales, chords or a tuner, and controlled `active` notes. It plays nothing itself: send its notes to a synth, a sampler
or MIDI out.

```tsx
const s = synth(audioContext()!, PRESETS["Glass Keys"]);
<PianoKeys from="C3" to="C5" computerKeys onNoteOn={(n, v) => s.noteOn(n, v)} onNoteOff={(n) => s.noteOff(n)} />
<PianoKeys from={60} to={71} highlight={{ C4: "brand-green", E4: true, G4: true }} active={$playing} noteLabels nameStyle="solfege" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `from` / `to` | note number or name | `C3` / `C5` | range; a black end note widens to the next white key |
| `onNoteOn` | `(note, velocity) => void` | | a key went down (velocity 0–1) |
| `onNoteOff` | `(note) => void` | | a key came up (after the sustain lets go) |
| `noteLabels` | `"c"` / `boolean` / `(note) => node` | `"c"` | names on the keys: only the Cs, every white key, none, or yours |
| `nameStyle` | `"letters"` / `"solfege"` | `"letters"` | C D E or Do Re Mi |
| `computerKeys` | `boolean` | `false` | A W S E D F T G Y H U J K O L P ; ' play while focused; Z / X octave; Space sustain |
| `global` | `boolean` | `false` | computer keys anywhere on the page (never while typing in a field) |
| `keyHints` | `boolean` | `true` | the computer-key letters on the keys |
| `sustain` | `boolean` / accessor | | the sustain pedal, from outside |
| `highlight` | notes, or `{ note: color \| true }` | | marked keys |
| `active` | `number[]` / accessor | | notes shown pressed from outside |
| `velocity` | `"position"` / `0–1` | `"position"` | fixed velocity instead of the press position (keys give 0.8) |
| `size` | `"sm"` / `"md"` / `"lg"` | `"md"` | key length |
| `orientation` | `"horizontal"` / `"vertical"` | `"horizontal"` | vertical: low notes at the bottom |
| `colors` | `"accent"` / `"rainbow"` | `"accent"` | pressed colour: the accent, or a HADİ colour per note |
| `color` | color token | accent | |
| `motion` | `false` / `"none"` / preset | on | key depth and the glow ripple |
| `pressMotion` | `(key, note, velocity) => void` / `false` | glow ripple | your own press effect |
| `disabled` / `readonly` | `boolean` | | not playable |
| `labels` | `{ keyboard?, key(note, name)?, octave(name)? }` | "Piano keyboard", note name | |
| `class` | class value | | |

`pianoLayout(from, to)` gives the key geometry, `keyAt(keys, x, y)` the key and velocity at a point; note helpers
(`noteName`, `parseNote`, `midiToFreq`) come from `march/studio/synth`.

## Accessibility

A `group` named "Piano keyboard" of buttons, one per key, each named by its note ("C#4") and `aria-pressed` while
down. One Tab stop: Left / Right (Up / Down when vertical) move between keys, Home / End jump to the ends, Enter (and
Space, unless computer keys are on) plays the focused key while held. Z / X announce the new octave in a polite live
region. A keyboard is never mirrored in right-to-left text: low notes stay on the left, as on every instrument.
Reduced motion: no press depth and no ripple.

## Composed of

The drag behavior (`track`), roving focus, and `play()` from the motion engine for the ripple.
