`Comment` is one comment: the author's avatar in their own colour, the name with a verified mark and a role badge, when
it was written, the text with @mentions picked out, an "edited" mark, the reactions under it, a Reply button and a "⋯"
menu. It only draws one comment from data and reports what people do; `CommentThread` builds a whole discussion from it.

## When to use

- A single comment: under a post, in a review, beside a document, in a moderation queue.
- A whole discussion with replies, sorting and a composer: **CommentThread**.
- A chat message in a conversation: **ChatBubble** / **ChatThread** (bubbles, runs, read receipts).

## How it works

Everything is read live (plain values, signals or getters). The colour comes from the author's `id` (or name) through the
same palette PresenceStack and LiveCursors use, so one person has one colour on every screen; `author.color` overrides it.

- **Body.** A string is shown as text with every `@word` turned into a mention (only the names in `mentions`, when given).
  With `onMention` the mentions become link buttons. Any node works as the body too.
- **Reactions.** `reactions` is `{ emoji, count, mine? }[]`; chips with a zero count are hidden. With `onReact` the chips
  become toggles and a "+" opens a ReactionPicker; you update the data (or let CommentThread do it). Counts roll and a new
  chip pops in.
- **Send states.** `pending` dims the comment and says "Sending…"; `failed` shows "Not sent." with Retry (`onRetry`).
- **Highlight.** When `highlight` turns true the comment washes in the accent colour once and fades back.

## Props

- `author` — `{ id?, name, src?, color?, verified?, role? }`; `time`; `body`; `edited`.
- `reactions`, `onReact(emoji, on)`, `picker` (emoji of the "+" picker, or false).
- `onReply`, `menu` (MenuItem[] of the "⋯" menu), `actions` (more buttons, or false for no actions row), `badges`.
- `avatar` (false or your own node), `mentions`, `onMention`, `pending`, `failed`, `onRetry`, `highlight`.
- `size` — `"md"` or `"compact"` (replies); `labels` — every text; `motion`, `enter`, `react`, `appear` — animations.

## Example

```tsx
import { Comment } from "march/ui";

function Review(props: { review: Review }) {
  let $reactions = props.review.reactions;
  const toggle = (emoji: string, on: boolean) => {
    $reactions = $reactions.map((r) => (r.emoji === emoji ? { ...r, count: r.count + (on ? 1 : -1), mine: on } : r));
  };
  return <Comment author={props.review.author} time={props.review.at} body={props.review.text}
    reactions={$reactions} onReact={toggle} onReply={() => openReply(props.review.id)}
    menu={[{ label: "Report", onSelect: () => report(props.review.id) }]} />;
}
```

## Common mistakes

- Expecting `onReact` to change the counts by itself: Comment only reports; update `reactions` (CommentThread does).
- Passing HTML as a string body: it is shown as text. Pass a node for rich content.
- Using a new author object without an `id`: the colour then comes from the name; give ids for stable colours.
