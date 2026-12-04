# TheaterPlayer

The watch page of a video site. A `VideoPlayer` (march/player) beside a side column with the **chapters** of the video
(the one playing marked, a press seeks there) and the **queue** of what plays next with an **Autoplay** switch. Under
the player the **timestamped comments** (TimedComments: avatars along the track, the comment at the current time pops
up, a field adds one at the moment you started typing); their avatars also sit on the Seekbar as marks. The **theater**
button (or the T key) widens the player to the whole row on a dark stage and moves the side column under it. When a
video ends, UpNext counts down to the next one (Autoplay on).

```tsx
<TheaterPlayer items={[
    { id: "a", title: "Ekmek yapımı", src: "/bread.webm", poster: "/bread.jpg", channel: "Mutfak", duration: 512,
      chapters: [{ start: 0, end: 60, title: "Un" }, { start: 60, end: 240, title: "Yoğurma" }],
      comments: [{ time: 70, text: "Harika yoğurma", name: "Ada", avatar: "/ada.jpg" }] },
    { id: "b", title: "Ekşi maya", src: "/starter.webm", poster: "/starter.jpg", channel: "Mutfak", duration: 420 },
  ]}
  bind:theater={$wide} me={{ name: "Sen" }} onComment={(text, s, video) => post(video.id, text, s)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `items` | `{ id, title, src, poster?, channel?, duration?, chapters?, thumbnails?, tracks?, comments? }[]` | — | the video playing and the queue after it |
| `current` | id | the first | `onItemChange(item)` on every start |
| `theater` / `bind:theater` | boolean | `false` | `onTheaterChange(on)`; button and T key |
| `autoplay` / `bind:autoplay` | boolean | `true` | the queue's switch; `onAutoplayChange(on)` |
| `onComment` | `(text, seconds, item) => void` | — | shows the comment field |
| `me` | `{ name, avatar? }` | — | the viewer in the comment field |
| `upNextSeconds` | number | `8` | countdown at the end |
| `parts` | `{ theater, chapters, queue, comments, upNext, marks }` | all `true` | turn a part off (`marks`: comment avatars on the Seekbar) |
| `player` | VideoPlayer props | — | anything else for the VideoPlayer |
| `labels` | `{ theater, exitTheater, chapters, queue, autoplay, comments }` | `t` texts | every text |
| `motion` | boolean | `true` | `false` (or reduced motion): no movement |
| `class` | class | — | parts: `m-th-main`, `m-th-video`, `m-th-side`, `m-th-chapters`, `m-th-chapter`, `m-th-queue`, `m-th-next`, `m-th-thumb`, `m-th-autoplay`, `m-th-comments`, `m-th-theater-btn`, `m-th-upnext`; state: `is-theater` |

## Accessibility

The chapters and the queue are labelled sections of ordered lists whose rows are buttons; the chapter playing is marked
(`is-active`, its time in the accent). The theater button is a toggle (`aria-pressed`) and T toggles it while focus is
in the player or the lists (never in a field). Autoplay is a switch. The comments keep TimedComments' keyboard (arrows
between pins) and announcements. RTL: the side column and the comment track mirror.
