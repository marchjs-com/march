`StoryViewer` shows stories full screen, the way Instagram or WhatsApp do: one picture at a time with progress bars on
top that fill while the story is shown, the person's name and time, optional reply field and heart at the bottom, and
gestures to move between stories and people. It is a `Dialog`, so it traps focus, locks the page behind it and closes
with Esc. You pass the list of people (groups) with their stories; it plays them and reports what the viewer did.

## When to use

- A row of people with story rings that open a full-screen player: **StoryViewer** (open it from a **StoryRing** or
  from **ProfileHeader**'s `onAvatar`).
- One image in a larger view without autoplay or progress: **MediaLightbox**.
- A slider of pictures inside the page: **Carousel**.

## How it works

`open` (boolean or accessor) shows or hides the dialog, and `onClose` is how it asks you to hide it: the close button, Esc,
dragging the story down, or the end of the last story all call it. You must set your `open` signal to false there.

`groups` is a list of `{ id, name, avatar?, items }` and each item is `{ id, src, alt?, time?, caption?, duration? }`
(`duration` in ms). `start` is the group to open first, as an index or an `id` (default 0). It is read when the viewer
opens, so set it before `open`.

- **Playing.** Each story is shown for its `duration`, else the viewer's `duration` prop (default 6000 ms); when the bar fills it
  moves to the next story, then the next person, and after the last story closes itself. The next picture is preloaded.
- **Gestures and keys.** Tap the first third of the picture to go back, anywhere else to go forward (mirrored in right-to-left
  pages). Press and hold pauses; release resumes. A horizontal swipe changes person with a slide; dragging down shrinks the
  story and closes it past a threshold. Left / Right arrows move, Space pauses, Esc closes.
- **Pause sources.** Holding, the pause button (or Space), and typing in the reply field each pause independently; it plays
  only when none is active.
- **Seen.** `onSeen(group, item)` is called each time a story is shown: mark it seen in your data there.
- **Reply and like.** The bottom bar exists only when you give a handler: `onReply(group, item, text)` shows the reply field
  and send button (a short "Sent" note appears after sending, `sentNote={false}` hides it), and `onLike(group, item, liked)`
  shows the heart. `liked(group, item)` tells the heart whether a story is already liked.

## Props

- `open`, `onClose`, `groups` — required.
- `start`, `duration` — first group and default story time.
- `onSeen`, `onReply`, `onLike`, `liked` — callbacks, see above.
- `progress`, `avatar`, `time`, `pauseButton`, `closeButton`, `arrows`, `sentNote` — show or hide parts (all default true).
  Hidden buttons keep their gestures and keys.
- `labels` — own texts: `dialog`, `play`, `pause`, `close`, `previous`, `next`, `like`, `send`, `sent`, `reply(group)`,
  `replyPlaceholder(group)` and `status(group, index, total)` (what screen readers hear on each story; `index` is 0-based).
- `class` — on the dialog (`m-story-dlg`).

## Example

```tsx
import { StoryViewer, StoryRing, type StoryGroup } from "march/ui";

function Stories(props: { groups: StoryGroup[]; markSeen: (storyId: string) => void }) {
  let $open = false;
  let $start = "";
  return <div>
    {props.groups.map((g) => (
      <StoryRing name={g.name} src={g.avatar} state="new" on:click={() => { $start = g.id; $open = true; }} />
    ))}
    <StoryViewer
      open={$open}
      onClose={() => { $open = false; }}
      groups={props.groups}
      start={$start}
      duration={5000}
      onSeen={(_g, item) => props.markSeen(item.id)}
      onReply={(g, item, text) => sendReply(g.id, item.id, text)}
      onLike={(g, item, liked) => setLike(item.id, liked)}
    />
  </div>;
}
```

## Accessibility and keyboard

The dialog is labelled "Stories" (`labels.dialog`) with focus kept inside. A polite live region announces "Name: story 2 of 5"
on each change. Every control is a named button; the arrows, pause and close buttons duplicate the gestures for people
who cannot swipe or hold. Left / Right, Space and Esc work when the focus is not in the reply field. The picture's `alt`
is the item's `alt`; give one to meaningful stories.

## Common mistakes

- Not closing in `onClose`: the viewer asks you to close, it does not hide itself.
- Changing `start` while open and expecting it to jump: it is read when the viewer is shown.
- Passing groups with empty `items`: there is nothing to show for that person.
- Relying on `onSeen` being called once per story: it runs every time a story is shown, including after going back.
