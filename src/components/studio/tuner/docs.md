# Tuner

A chromatic and instrument tuner. It listens to the microphone or any `march/audio` source (its waveform readings),
finds the pitch with `detectPitch` (YIN, `march/av/pitch`) and shows the note, its octave and the cents off on a
Gauge needle with a green zone (±5 cents) and a strobe band that drifts sharp or flat and stands still in tune.
Instrument presets pick the nearest string; the reference A4 goes from 430 to 450 Hz; note names in English or solfège.

```tsx
<Tuner instrument="guitar" />
<Tuner source={audioSource(stream)} instrument="baglama" names="solfege" a4={442} onInTune={(n) => toast(n.name)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `source` | `AudioSourceLike` | `"mic"` | what to listen to |
| `a4` | `number` | `440` | reference A4, 430–450 Hz |
| `instrument` | `string \| TunerInstrument` | `"chromatic"` | guitar, bass, ukulele, violin, baglama, or `{ name, strings }` (MIDI) |
| `instruments` | `Record<string, TunerInstrument>` | the built-in ones | presets in the picker |
| `names` | `"en" \| "solfege" \| string[]` | solfège in Turkish, else "en" | note names |
| `tolerance` | `number` | `5` | in tune within ± cents |
| `display` | `"both" \| "needle" \| "strobe"` | `"both"` | |
| `autoStart` | `boolean` | `false` | listen at once |
| `detect` | `{ threshold, minFreq, maxFreq, minLevel }` | | pitch detection |
| `onNote` | `(note \| null) => void` | | a new note |
| `onInTune` | `(note) => void` | | the note became in tune |
| `parts` | `{ gauge, strobe, note, frequency, cents, strings, instruments, reference, start, status }` | all on | |
| `labels` | `{ tuner, start, stop, idle, listening, denied, unsupported, inTune, reference, instrument, cents, off(c) }` | translated | |
| `motion` | `boolean \| "none"` | `true` | strobe drift, needle spring, in-tune pop |
| `celebrate` | `false \| (el) => void` | a glow pop | the in-tune effect |
| `class` | class value | | |

Helpers: `detectPitch(samples, sampleRate, options)`, `hzToMidi(hz, a4)`, `midiToHz(midi, a4)`, `midiToName(midi, options)`
(`march/av/pitch`); here: `noteAt(midi, freq, a4, names)`, `nearestString(freq, strings, a4)`, `TUNER_INSTRUMENTS`.

## Accessibility

A `group` named "Tuner". The Gauge is a `meter` of the cents. A polite live region says the note and whether it is in
tune ("A4, 12 cents flat"), at most every 1.5 s and only when that changes; a denied or missing microphone is
announced too. Start / Stop is a toggle button (`aria-pressed`); the instrument picker is a radio group, the
reference a number field. Reduced motion: the strobe stands still, no pop.

## Composed of

Gauge, Segmented, NumberInput, Button; `toAudioSource` (march/audio) and `detectPitch` (march/av/pitch).
