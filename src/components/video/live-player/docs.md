# LivePlayer

The player of a live stream. A `VideoPlayer` (march/player) with:

- a **LIVE** badge in the top bar whose dot pulses while you are at the live edge (dimmed once you fell behind);
- **Go live**: shown once you are more than `behindAt` seconds behind the live edge (after a pause or a seek back); a
  press jumps to the edge and plays;
- the **viewer count** rolling to its new value (CountRoll, compact: "1.3K");
- the **live chat** beside the player (ChatThread, and ChatComposer when `onSend` is given); a bar button shows and
  hides it, and on a narrow box it goes under the player.

The live edge is the end of the stream's seekable window (else of what is buffered): `liveEdge(handle)` gives it.

```tsx
<LivePlayer src="/live/konser.m3u8" title="Gece konseri" viewers={$watching}
  messages={$chat} onSend={(text) => send(text)} bind:chat={$chatOpen} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` / `poster` / `title` / `tracks` | VideoPlayer's | — | the stream (HLS / DASH where the browser plays them natively) |
| `live` | boolean | the player's `live()` | force the live state (a stream without an end is live) |
| `viewers` | number | — | watching now (rolls) |
| `messages` | `ChatMessage[]` | — | the chat, oldest first (ChatThread's messages) |
| `onSend` | `(text) => void` | — | shows the composer |
| `chat` / `bind:chat` | boolean | `true` | the chat column; `onChatChange(on)` |
| `behindAt` | seconds | `10` | behind the edge before Go live shows |
| `autoplay` | boolean | `false` | start at once |
| `parts` | `{ badge, goLive, viewers, chat, composer }` | all `true` | turn a part off |
| `player` | VideoPlayer props | — | anything else for the VideoPlayer |
| `labels` | `{ live, goLive, chat, chatRegion, placeholder, viewers(n), behind, atLive }` | `t` texts | every text |
| `motion` | boolean | `true` | `false` (or reduced motion): no pulse, no roll |
| `class` | class | — | parts: `m-lp-video`, `m-lp-top`, `m-lp-badge`, `m-lp-viewers`, `m-lp-title`, `m-lp-golive`, `m-lp-chat-btn`, `m-lp-chat`, `m-lp-thread`, `m-lp-composer`, `m-lp-status`; states: `is-live`, `is-behind`, `is-chatting` |

## Accessibility

The viewer count is one image with a spoken name ("1.3K watching"); the rolling digits are hidden. Falling behind and
being live again are said once each (a polite status), never repeatedly. Go live and the chat toggle are labelled
buttons (the toggle carries `aria-pressed`); the chat is a labelled region with ChatThread's log and ChatComposer's
labelled field. Reduced motion: the dot does not pulse and the count does not roll. RTL: the bar and the chat mirror.
