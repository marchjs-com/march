`ChatBubble` draws one message of a conversation the way messaging apps do: your own messages on the end side in the
accent colour, the other person's on the start side on the card colour. Around the text it carries everything a chat
message needs: the sender's name in group chats, a quote of the message being answered, the time, delivery ticks
(sending, sent, delivered, read, failed with a retry link), an "edited" note and reaction chips. It also offers the two
gestures people expect: hover or focus shows React and Reply buttons, and dragging the bubble sideways replies to it.
You render one ChatBubble per message; the list, scrolling and grouping are yours (or ChatThread's).

## When to use

- A single chat or direct message in a list you build yourself: **ChatBubble**.
- A whole conversation with grouping, day separators and a typing line already done: **ChatThread**, which draws
  ChatBubbles.
- The field where the message is written: **ChatComposer**.
- Comments under a post (threaded, not left/right): a comment list with **Avatar** and text; a bubble is for chat.
- Only the quoted part (above a composer, in a notification): **ReplyQuote**.

## How it works

`ChatBubble` runs once and returns a `<div class="m-msg">` row. Every value prop accepts a plain value or an accessor /
signal and only its part updates: the ticks when `status` changes, the chips when `reactions` changes, and so on.

- **Mine or theirs.** `mine` puts the bubble at the end side (`m-msg-mine`, row reversed) with the accent gradient
  (brand blue unless `m:color` gives another colour); theirs is on the surface colour with a thin border.
- **Runs.** `position` says where the bubble sits in consecutive messages of one sender: `"first"`, `"middle"`,
  `"last"` or `"single"` (default). The inner corners tighten and only the last (or single) bubble keeps the small tail
  corner. You compute it from your list (same sender as the previous / next message).
- **Big emoji.** A text of one to three emoji only, without a reply quote, is drawn large without the bubble.
- **Time.** `time` is a `Date`, ISO string or timestamp, written into a `<time datetime>` as the active locale's short
  time (or `formatTime(date)`). A value that is not a valid date is shown as given.
- **Ticks** appear only on your own messages that have a `status`: a clock (sending), one tick (sent), two ticks
  (delivered), two coloured ticks (read), a warning sign in the danger colour (failed). With `status="failed"` and
  `onRetry`, a "Not sent · Retry" link appears under the bubble.
- **Sender** is shown on bubbles that are not yours whenever `sender` is set, coloured by `senderColor` (0–3: orange,
  blue, green, purple). Pass it only on the first bubble of a run.
- **Drag to reply** (when `onReply` is set and `swipe` is not `false`): a horizontal drag, away from the edge the
  bubble hugs, moves it up to 72 px while an arrow fades in; past 52 px it is "armed", and letting go calls `onReply`.
  The bubble springs back on the motion engine. Drags that start on a button or link are ignored.

## Props

- `text` — the message text (line breaks kept).
- `mine` — `true` for your own message.
- `position` — `"single"` (default), `"first"`, `"middle"`, `"last"`.
- `time` — when it was sent; `formatTime` — `(date) => string` for your own time text.
- `status` — `"sending"`, `"sent"`, `"delivered"`, `"read"` or `"failed"`; only drawn when `mine`.
- `ticks` — `true` (default), `false`, or `(status) => node` for your own mark.
- `sender` / `senderColor` — name over the text in group chats and its colour index (default `0`).
- `reply` — `{ name, text }` of the quoted message, drawn as a ReplyQuote (`inverse` look in your own bubble).
- `reactions` — `{ emoji, count, mine? }[]`, drawn as small pill Buttons under the bubble; the count shows from 2.
- `edited` — adds "edited" next to the time.
- `labels` — your own words for any of `sending`, `sent`, `delivered`, `read`, `failed`, `edited`, `retry`, `react`,
  `reply`.
- `replyHint` — the arrow shown while dragging: `true` (default), `false`, or your own node.
- `swipe` — `false` turns drag-to-reply off and keeps only the Reply button.
- `tools` — `false` hides the React / Reply buttons. `reactIcon` / `replyIcon` replace their icons.
- `children` — extra content above the text: a photo, a voice note, a link preview.
- `class` — extra classes on the row.

## Events

- `onReact(emoji)` — a reaction chip was pressed; toggle the user's reaction in your data.
- `onReactMenu(anchor)` — shows the React button; called with the button element so you can open a ReactionPicker
  next to it.
- `onReply()` — shows the Reply button and enables drag-to-reply.
- `onRetry()` — the retry link of a failed message was pressed.

## Example

```tsx
import { ChatBubble } from "march/ui";
import { For } from "march";

interface Msg { id: string; from: string; text: string; at: number; status?: "sent" | "read" | "failed";
  reactions: { emoji: string; count: number; mine?: boolean }[] }

function Conversation(props: { me: string; send: (m: Msg) => void; react: (m: Msg, e: string) => void }) {
  let $messages: Msg[] = [];
  let $replyTo = null as Msg | null;
  // place in a run: compare with the neighbours
  const position = (i: number) => {
    const same = (j: number) => $messages[j]?.from === $messages[i]!.from;
    return same(i - 1) ? (same(i + 1) ? "middle" : "last") : same(i + 1) ? "first" : "single";
  };
  return <div class="conversation">
    <For each={$messages} key="id">{(m, i) =>
      <ChatBubble mine={m().from === props.me} text={m().text} time={m().at} status={m().status}
        position={position(i())} reactions={m().reactions}
        onReact={(emoji) => props.react(m(), emoji)}
        onReply={() => { $replyTo = m(); }}
        onRetry={() => props.send(m())} />}
    </For>
  </div>;
}
```

## Accessibility and keyboard

The text, time and ticks are read in order; each tick is an image named "Sent", "Delivered", "Read", "Not sent" (or
your `labels`). Reaction chips are buttons with `aria-pressed` (pressed when `mine`) named like "❤️ 2". The React and
Reply buttons are real IconButtons that appear on hover and when anything in the row has keyboard focus, so dragging is
never the only way to reply. Tab reaches the chips, the retry link and the tool buttons.

## Common mistakes

- Passing `sender` on every message of a run: the name then repeats on each bubble. Pass it on the first one only.
- Expecting ticks on messages that are not `mine`: the status of someone else's message is not shown.
- Setting `onReactMenu` without opening anything: the button appears but does nothing. Open a ReactionPicker (for
  example in a Popover anchored to the element you receive).
- Mutating `reactions` in place: replace the array (or the message object) so the chips update.
