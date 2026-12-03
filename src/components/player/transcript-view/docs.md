# TranscriptView

The whole transcript of a recording, grouped into paragraphs by speaker (an avatar, a colored name, a timestamp that seeks). Click any word to jump to it; the spoken word is marked by a pill that glides from word to word; the view follows the time until the reader scrolls away (a "back to now" chip brings it back). A search box counts the matches and walks them (Turkish-aware: "istanbul" finds "İstanbul"); copy and export write SRT, WebVTT, text or JSON through march/captions. Long transcripts draw only the visible paragraphs.

```tsx
<TranscriptView player={player} src="/podcast-1.whisper.json"
  speakers={{ SPEAKER_00: { name: "Mert", avatar: "/mert.jpg" }, SPEAKER_01: { name: "Ece" } }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `track` | `CueTrack` / accessor | | Whisper JSON (words + speakers) is ideal; any march/captions track works (cues without word times get words spread by length) |
| `src` | `string` | | a file loaded through march/net, format detected |
| `lang` | `string` | the track's | `lang` of the text |
| `player` | `MediaPlayer` | | followed and seeked |
| `time` | `number` / accessor | `0` | without a player |
| `onSeek` | `(seconds) => void` | | a word, a timestamp or Enter on a paragraph |
| `speakers` | `{ [id]: { name?, avatar?, color? } }` / `false` | ids as names, colors by name | `false` hides speaker headers |
| `avatars` | `boolean` | `true` | Avatar beside the name (initials without an image) |
| `timestamps` | `boolean` | `true` | link buttons that seek |
| `follow` | `boolean` | `true` | the view glides to the spoken paragraph; the reader's scroll pauses it (FollowChip) |
| `highlight` | `"word"` `"paragraph"` `false` | `"word"` | the gliding word pill, only the paragraph tint, or nothing |
| `search` | `boolean` | `true` | SearchBox, match count, ↑ ↓ (Enter / Shift+Enter) |
| `query` | `string` | | `bind:query` |
| `tools` | `false` / `("copy" \| "srt" \| "vtt" \| "txt" \| "json")[]` | all | CopyButton and a Download menu |
| `filename` | `string` | `"transcript"` | without extension |
| `onExport` | `(format, text) => void` | | instead of the download |
| `virtualize` | `boolean` / `number` | `300` | VirtualList from this many paragraphs |
| `gap` | `number` | `2` | a pause (s) that starts a paragraph |
| `onWord` | `(word, start) => void` | | a word was clicked |
| `dictionary` | `(word, { lang, cue, target }) => Gloss \| null` (or a Promise) | | a small gloss over every word of the drawn paragraphs (cached; virtualized rows look up only what is drawn) |
| `hints` | `"inline"` `false` | `"inline"` with a dictionary | (a click on a word seeks, so there is no popover here: CaptionOverlay has it) |
| `targetLang` | `string` | the page language | the dictionary's `target` |
| `speak` | `(text, lang) => void \| Promise` / `false` | the system voice when there is one | reads a paragraph; the system voice marks each word as it is said |
| `sayButton` | `boolean` | with a dictionary and a voice | a "Read aloud" button in each paragraph header |
| `motion` | `boolean` | `true` | false or reduced motion: the pill and the view jump |
| `labels` | texts by key | translated | `region`, `list`, `search`, `matches` ("{0} of {1}"), `none`, `prev`, `next`, `copy`, `export`, `back`, `empty`, `loading`, `error`, `seek` ("Go to {0}"), `say` ("Read aloud"), `srt`, `vtt`, `txt`, `json` |
| `class` | class value | | the height is `--m-tr-height` (28rem) |

Helpers: `buildParagraphs(cues, { gap, max })`, `transcriptText(paras, name)`, `stamp(seconds)`.

## Accessibility

A named region holding a list of paragraphs; one paragraph is in the Tab order, ↑ ↓ Home End move between them, Enter or Space seeks to the focused one. The paragraph being spoken has `aria-current="time"`. The match count is a polite live region; timestamps are named "Go to 1:23". Words keep their reading order (the highlight is a decoration under them). Reduced motion stops the glide and the follow scroll animation. Glosses are shown as ruby (hidden from readers, in the word's title); "Read aloud" is a labelled icon button.

## Composed of

SearchBox, IconButton, Button, CopyButton, Menu, Avatar, VirtualList, FollowChip, SpeakerLabel.
