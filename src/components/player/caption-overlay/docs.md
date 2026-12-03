# CaptionOverlay

Captions over a video, or anywhere: the cue showing now from one of several language tracks (a second language stacked under it for dual captions), with the positions the file gives (WebVTT line / position / align, ASS anchors, vertical text), SDH speaker names and sound cues, words that open a gloss from your dictionary (or show small glosses over every word) and can be pronounced, a smart position that moves off text burned into the picture, and live captions. The viewer's look (font, size, colors, box, edge, position) comes from `march/captions/style` as `--m-cap-*` variables; `CaptionSettings` (its own component) edits it with a live preview.

```tsx
<div sx={{ position: "relative" }}>
  <Media kind="video" src="/clip.webm" />
  <CaptionOverlay player={player} lang="tr" secondLang="en"
    tracks={[{ lang: "tr", label: "Türkçe", src: "/clip.tr.vtt" }, { lang: "en", label: "English", src: "/clip.en.vtt" }]} />
</div>
<CaptionOverlay player={player} tracks={tracks} dictionary={(word, { lang, target }) => api.gloss(word, lang, target)} hints="inline" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `tracks` | `{ lang, label?, track? , src?, default? }[]` | the caption tracks of `player.item()` | `src` files load on first use through march/net, any march/captions format |
| `track` | `CueTrack` | | one parsed track instead of `tracks` |
| `lang` | `string` / `null` / `"off"` | the `default` track, else the first | `bind:lang`; a base language matches (`en` → `en-GB`) |
| `secondLang` | `string` | | dual captions: a second language stacked under the first (smaller, `--m-cap-second-color`) |
| `player` | `MediaPlayer` | | its time drives the cues |
| `time` | `number` / accessor | `0` | without a player |
| `video` | `HTMLVideoElement` | the player's element | for `avoid="auto"` |
| `settings` | `Partial<CaptionPrefs>` | | forced by the app (wins over the saved look) |
| `storageKey` | `string` / `false` | `"m-captions"` | the saved look (managers/storage `persisted`); `false`: not saved |
| `speakers` | `"chip"` `"label"` `false` | `"chip"` | a colored name chip, an "[MERT]" label (SpeakerLabel), or nothing |
| `sdh` | `boolean` / `{ speakers, sounds }` | `true` | `false` hides speaker names, sound cues and `[bracketed]` sounds in a line |
| `soundIcon` | text / node / `false` | ♪ for music, 🔊 otherwise | before a sound cue (italic) |
| `onWord` | `(word, cue, lang, el) => void` | | every word becomes a button (tap, click, Enter) |
| `dictionary` | `(word, { lang, cue, target }) => Gloss \| null` (or a Promise) | | every word becomes a button that opens a gloss popover under it: `{ gloss, pos?, ipa?, examples? }`; lookups are cached per word (`lookupWord`) |
| `hints` | `"popover"` `"inline"` `false` | `"popover"` | `"inline"` also writes a small gloss over each word (ruby), for learners |
| `targetLang` | `string` | `secondLang`, else the page language | the `target` given to the dictionary |
| `speak` | `(text, lang) => void \| Promise` / `false` | the system voice (speechSynthesis) when there is one | a pronounce button in the gloss popover and "say the line" on cues; the system voice marks each word as it is said (boundary events) |
| `sayButton` | `boolean` | with interactive words and a voice | the "say the line" button on each cue |
| `avoid` | `AvoidRect[]` / `(time) => AvoidRect[]` / `"auto"` | | rectangles (0–1 of the frame) of burned-in text; the captions glide up (or down) off them; `"auto"` looks at the frame every `avoidEvery` s (same-origin video only; a tainted frame is skipped silently) |
| `avoidEvery` | `number` | `2` | seconds |
| `live` | URL / async iterable / `(push) => stop` | | live captions: `ws:`/`wss:` → WebSocket, other URLs → event stream (march/net); messages `{ text, final?, id?, speaker?, lang? }` or a string (final) |
| `liveLines` | `number` | `2` | rolling lines; a partial line is lighter |
| `liveHold` | `number` | `6000` | ms without a message before the lines clear; `0` keeps them |
| `animation` | `"fade"` `"rise"` `"none"` / `(el, cue) => …` | `"fade"` | how a cue comes in |
| `motion` | `boolean` | `true` | false or reduced motion: cues appear and move at once |
| `announce` | `boolean` | `false` | a polite live region reads new cues (off: a video's own captions would be read twice) |
| `colors` | `boolean` | `true` | keep the file's colors |
| `inline` | `boolean` | `false` | flows in the page instead of covering its positioned parent |
| `onCue` | `(cues) => void` | | the cues showing now, on change |
| `onError` | `(error) => void` | | a track or the live feed failed |
| `labels` | `{ region, live, say, pronounce, lookup, notFound, gloss }` | "Captions", "Live captions", "Say the line", "Pronounce {0}", "Looking up…", "No translation found", "Meaning of {0}" (translated) | |
| `class` | class value | | |

The look is a set of CSS variables on the root: `--m-cap-size`, `--m-cap-color`, `--m-cap-bg`, `--m-cap-edge`, `--m-cap-font` (VideoPlayer and the streaming parts read the same ones). Helpers: `placeStyle(position)`, `cueSpeaker(cue)`, `isSoundCue(cue)`, `bareWord(token)`, `rollLines(lines, msg, max)`, `connectLive(feed, push)`, `avoidShift(box, rects)`, `detectTextBands(video, canvas)`; re-exported: `captionPrefs`, `captionVars`, `cleanPrefs` (march/captions/style), `lookupWord`, `canSpeak`, `systemSpeak` (march/captions/learn). `speakerSlot` lives in SpeakerLabel, `loadCaptions` in march/captions.

## Accessibility

The overlay is a named region; `announce` makes it a polite live region. Each cue carries its `lang` and `dir="auto"` (right-to-left text is set right). Word buttons are real buttons (Tab, Enter, Space) with the word as their name; with a dictionary they say `aria-haspopup="dialog"` and `aria-expanded`, the popover is named "Meaning of …", takes focus and gives it back to the word on Escape. Inline glosses are hidden from readers and added to the word's name ("Merhaba (hello)"). "Say the line" and pronounce are labelled icon buttons. Sound glyphs are hidden from readers; the sound text stays. Reduced motion (or `motion={false}`) turns entrances, the smart-position glide and the popover entrance off.

## Composed of

SpeakerLabel, Popover, IconButton.
