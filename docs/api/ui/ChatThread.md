`ChatThread` is the scrolling list of messages of a conversation. You hand it an array of messages (oldest first) and it
does the chat-specific work: it groups consecutive messages of the same sender into runs with one tail, inserts "Today" /
"Yesterday" / date separators, shows who is typing at the bottom, lets people react to a message, keeps the view stuck to
the newest message, and animates new messages in. Each message is drawn by a **ChatBubble**; you only describe data.

## When to use

- The message history of a chat or a support conversation: **ChatThread**, with a **ChatComposer** under it.
- A single bubble outside a list (a preview, a notification): **ChatBubble**.
- A list of conversations (inbox with last message and unread count): a list of **ListRow**s, not ChatThread.
- A comment section with threads and votes: a feed built from your own rows; ChatThread is linear and bubble-shaped.

## How it works

`ChatThread` runs once and returns a scrolling `<div role="log">`. `messages` may be an accessor or a signal; every
change recomputes the entries and updates only the rows that changed. Rows are keyed by `message.id`, so an edit or a new
reaction updates one bubble instead of rebuilding the list. **Ids must be unique and stable.**

A message is `{ id, text?, mine?, time, status?, senderId?, senderName?, senderAvatar?, reply?, reactions?, edited?,
image? }`. `mine` puts the bubble on your side. `status` is `"sending" | "sent" | "delivered" | "read" | "failed"`. `time`
is a Date, an ISO string or a timestamp.

- **Runs.** Neighbouring messages join a run when they come from the same sender (all `mine` messages are one sender;
  otherwise `senderId`, falling back to `senderName`), are on the same calendar day and are less than `runMinutes`
  apart (default 5). Inside a run the bubbles are stacked tightly and only the last one has the tail.
- **Group chat.** With `group`, messages from others show the sender's name on the first message of a run (a colour per
  sender, from the four HADİ colours, chosen by hashing the sender) and the avatar on the last one.
- **Day separators.** Whenever the date changes a separator with `dayLabel(date)` is inserted: "Today", "Yesterday" or
  the medium date. `days={false}` removes them; `days={(date) => …}` makes your own content. Read once.
- **Reactions.** `onReact(message, emoji)` makes reaction chips clickable and adds a reaction picker that opens under a
  message from its bubble tool; picking calls `onReact`, the picker closes (Esc or a click elsewhere also closes it).
  Without `onReact` the chips are read-only. You decide what toggling means: add or remove your reaction and send a new
  array in `reactions`.
- **Reply and retry.** `onReply(message)` shows a Reply action on each bubble; `onRetry(message)` shows Retry on
  messages whose `status` is `"failed"`.
- **Scrolling.** The first render goes straight to the bottom. While the reader is at the bottom (within 80 px) new
  messages and typing changes keep it pinned there. Scrolled up, new messages are not shown by force; a "N new" button
  floats at the end (`jump`) and takes the person down. A message you send (`mine`) always scrolls to the bottom. The
  count resets when the reader returns to the end.
- **Motion.** After the first render, new messages animate: yours rise from the composer on a spring, theirs slide in
  from their side (mirrored in right-to-left). `motion={false}` also makes the scrolling instant.
- **Typing.** `typing` is a list of names; the TypingIndicator at the end shows them.

The root is `height: 100%` with its own overflow, so give the parent a definite height (a flex column with `min-height:
0` works well) and the thread scrolls inside it.

## Props

- `messages` — the messages, oldest first. Accessor or signal.
- `typing` — names typing now (`["Ayşe"]`). Empty hides the indicator.
- `group` — group-chat mode (sender names and avatars).
- `onReact` — `(message, emoji) => void`; turns on reactions.
- `onReply` — `(message) => void`; shows the Reply action.
- `onRetry` — `(message) => void`; shows Retry for failed messages.
- `runMinutes` — maximum gap inside a run; default 5.
- `label` — accessible name of the log; default "Messages" (translated).
- `days` — `true` (default), `false`, or `(date: Date) => content`.
- `jump` — the "N new" button: `true` (default), `false`, or `(count) => content`.
- `jumpColor` — colour token of that button; default blue (Aktivite).
- `motion` — `false` for no entrance animation and instant scrolling.
- `class` — extra classes on the root.

## Example

```tsx
import { ChatThread, ChatComposer } from "march/ui";

export function SupportChat() {
  let $messages: ChatMessage[] = [
    { id: "1", text: "Hi, my order is late.", mine: true, time: Date.now() - 3_600_000, status: "read" },
    { id: "2", text: "Let me check that for you.", senderName: "Deniz", time: Date.now() - 3_000_000 },
  ];
  let $typing: string[] = ["Deniz"];

  // Toggle my reaction by returning a new reactions array for that message
  const react = (m: ChatMessage, emoji: string) => {
    $messages = $messages.map((x) => (x.id === m.id ? { ...x, reactions: toggleReaction(x.reactions ?? [], emoji) } : x));
  };

  return (
    <div style="display:flex; flex-direction:column; height:100dvh">
      <ChatThread messages={$messages} typing={$typing} onReact={react} onRetry={(m) => resend(m)} />
      <ChatComposer onSend={(text) => $messages = [...$messages, { id: crypto.randomUUID(), text, mine: true, time: Date.now() }]} />
    </div>
  );
}
```

## Accessibility and keyboard

The thread has `role="log"` and `tabindex="0"`, so it can be focused and scrolled with the arrow and page keys, and
screen readers announce messages as they are added. `label` names it. Day separators have `role="separator"`. When the
reaction picker opens, focus moves into it; Esc closes it. The "N new" button is a real Button with text.

## Common mistakes

- Messages without stable ids (`id: Math.random()` on every render): every update rebuilds all rows and replays the
  animations. Use the server id or generate once.
- Newest-first order: the list must be oldest first.
- Mutating a message in place (`m.reactions.push(…)`): create a new message object so the row sees the change.
- Putting the thread in an auto-height parent: nothing scrolls and "stick to the bottom" has nothing to do. Give it a
  height.
- Changing `days`, `jump` or `runMinutes` later: these are read once.
