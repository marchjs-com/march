# StoryViewer

Full-screen stories on a dark stage. StoryProgress bars fill on top; a tap on the start third goes back and anywhere
else forward (mirrored in RTL); pressing and holding pauses; a horizontal swipe moves to the next or previous person
with a slide; dragging down shrinks the story and closes it past 120 px (or a quick flick). The bottom bar has a reply
field (typing pauses) and a LikeButton. The next picture is preloaded. It is a Dialog: focus stays inside, Esc closes
and focus returns to the ring that opened it.

Video stories: give an item `video` (its URL; `src` stays the poster) or `kind: "video"` (then `src` is the video). The
bar fills over the video's own length once its metadata is in (`duration` until then), waits while the video buffers,
every pause (hold, the pause button, Space, typing a reply) pauses the video too, and its end moves to the next story.
They start muted (browsers only autoplay muted video); a mute button joins the header when any story is a video.

```tsx
<StoryViewer open={$open} onClose={() => $open = false} groups={stories} start={tappedId} onSeen={markSeen} onReply={send} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `open` / `onClose` | boolean / `() => void` | — | |
| `groups` | `StoryGroup[]` | — | `{ id, name, avatar, items: { id, src, alt, time, caption, duration, video, kind, poster }[] }` |
| `start` | index or id | 0 | person to start with |
| `duration` | ms | 6000 | per story (an item's `duration` wins; a video's own length wins over both) |
| `onSeen` | `(group, item) => void` | — | each story shown |
| `onReply` | `(group, item, text) => void` | — | shows the reply field |
| `onLike` / `liked` | `(group, item, on)` / `(group, item) => boolean` | — | shows the heart |
| `progress` | boolean | `true` | the progress bars on top |
| `avatar`, `time` | boolean | `true` | the person's avatar and the story's relative time in the header |
| `pauseButton`, `closeButton` | boolean | `true` | the header buttons (Space / hold still pause; Esc and dragging down still close) |
| `arrows` | boolean | `true` | the previous / next buttons (taps, swipes and ← → still move) |
| `sentNote` | boolean | `true` | the "Sent" note after a reply |
| `muted` | boolean | `true` | video stories start muted |
| `onMuteChange` | `(muted) => void` | — | the mute button changed the sound |
| `muteButton` | boolean | `true` | the mute / unmute button (only when a story is a video) |
| `labels` | object | `t` texts | `dialog`, `play`, `pause`, `mute`, `unmute`, `close`, `previous`, `next`, `like`, `send`, `sent`, `reply(group)`, `replyPlaceholder(group)`, `status(group, index, total)` |
| `class` | class | — | on the dialog; parts: `m-story-stage`, `-top`, `-head`, `-who`, `-time`, `-pause`, `-mute`, `-close`, `-video`, `-caption`, `-prev`, `-next`, `-bar`, `-input`, `-send`, `-sent` |

```tsx
const stories = [{ id: "a", name: "HADİ", items: [{ id: "1", src: "cover.jpg", video: "clip.mp4" }, { id: "2", src: "photo.jpg" }] }];
<StoryViewer open={$open} onClose={close} groups={stories} muted={false} labels={{ mute: "Sound off", unmute: "Sound on" }} />
<StoryViewer open={$open} onClose={close} groups={stories} arrows={false} pauseButton={false} time={false}
  labels={{ close: "Leave", replyPlaceholder: (g) => `Say something to ${g.name}…`, sent: "Delivered" }} class="my-stories" />
```

## Accessibility

A modal dialog named "Stories". ← / → move (mirrored in RTL), Space pauses, Esc closes; previous / next buttons
appear on hover and on keyboard focus, the pause and mute buttons have `aria-pressed`. A polite live region says "HADİ: story 2 of
3"; the progress bar has its own value text.

## Composed of

Dialog, Avatar, StoryProgress, LikeButton, IconButton, ListRow, Picture, TextInput.
