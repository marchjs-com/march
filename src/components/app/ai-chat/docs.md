# AiChat

The conversation screen of an AI assistant, on hooks only: the app gives `respond(ctx)`, which streams chunks (text,
reasoning, tool calls, citations) or returns the whole answer; AiChat never talks to a model itself. The answer is
Markdown drawn by March's safe renderer (never HTML), block by block while it streams: new words fade in behind a soft
caret, fenced code becomes a CodeView. Numbered citation chips (`[1]`) light their source card, tool calls are cards
with their input and output (JsonView) and a spinner that turns into a check, reasoning folds into "Thought for 4 s".
Every answer can be copied, regenerated or rated; your questions can be edited. Messages keep a tree: regenerate or
edit adds a sibling, "‹ 2 / 3 ›" switches between them. Send turns into Stop while an answer streams (the
AbortSignal of `respond` aborts; Escape does the same).

```tsx
<AiChat respond={async function* ({ messages, signal }) { for await (const piece of myModel(messages, signal)) yield piece; }}
  suggestions={["Plan a trip to Kapadokya", { label: "Explain a bill", prompt: "Explain this electricity bill line by line" }]} />

// march/ai's chat() streams the user's own provider (the page's CSP must allow its origin):
import { chat } from "march/ai";
<AiChat respond={({ messages, signal }) => chat({ provider, key, model, messages, signal }).then((r) => r.text)} />
```

What `respond` may yield: a text delta (`"Hello"` or `{ text }`), `{ reasoning }`, `{ tool: { id, name, input, status,
output, error } }` (merged by id), `{ cite: { id, title, href, snippet } }`; march/ai's parts (`{ type: "text" }`,
`{ type: "tool_call" }`, `{ type: "tool_result" }`) work as they are.
`{ view }` puts your own node in the answer, under its tool cards: an approval card while an agent waits for a yes.

An agent that acts in the app (march/ai/agent) plugs in as it is, its approvals drawn with ActionApproval:

```tsx
import { agentRespond } from "march/ai/agent";
import { commandTools } from "march/ai/tools";
import { approvalCard } from "march/app";
<AiChat respond={agentRespond({ provider, key, model, tools: () => commandTools({ group: "Tasks" }), card: approvalCard })} />
```

ChatThread and ChatComposer (march/composite) are the person-to-person chat (bubbles, reactions, voice notes); an
assistant's answer is a page of Markdown with tools and sources, and its composer stops a running answer, so AiChat
draws its own column and field from the same minimal parts (Textarea, IconButton, Chip, CopyButton).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `respond` | `(ctx) => AsyncIterable \| Iterable \| Promise<string> \| string` | — | `ctx`: `{ messages, signal, attachments, history }` |
| `initial` | `AiChatMessage[]` | — | the conversation to start from (read once) |
| `onChange` | `(messages) => void` | — | after each answer, edit, branch switch or rating |
| `onFeedback` | `(message, "up" \| "down" \| null) => void` | — | shows like / dislike under answers |
| `suggestions` | `(string \| { label, prompt, icon })[]` | — | starter prompts of the empty chat |
| `name` | string | "Assistant" | the assistant's name |
| `model` | node | — | a slot beside the name (a label or a model picker) |
| `avatars` | `boolean` / `{ user, assistant }` | `false` | avatars beside messages |
| `density` | `comfortable` `compact` | `comfortable` | spacing |
| `texts` | `{ greeting, intro, placeholder, send, stop, copy, regenerate, edit, thinking, sources, thought(s), branch(i, n), cite(n, title)… }` | translated | every text |
| `sendIcon` / `stopIcon` / `icon` | icon | arrow / square / sparkles | `icon={false}` hides the empty state's icon |
| `code` | `(source, lang) => node` | CodeView | draws a fenced code block (`source` is an accessor while it streams) |
| `markdown` | `MarkdownOptions` | — | images, newTab, headingOffset |
| `actions` | `boolean` / `{ copy, regenerate, edit, branches }` | `true` | the message actions |
| `onAttach` | `() => void` | — | shows the attach button; the app opens its own picker |
| `attachments` / `onRemoveAttachment` | `{ id, name }[]` / `(a) => void` | — | chips over the field |
| `onSend` | `(text) => void` | — | after a question is sent |
| `api` | `(api) => void` | — | `{ send, stop, regenerate, clear, messages, busy }` |
| `disabled` | boolean | — | the composer cannot send |
| `jump` | boolean | `true` | the "Jump to latest" pill while scrolled up |
| `color` | theme token | the accent | the send button and your messages |
| `motion` | `false` `"none"` / `{ words, caret, enter }` | on | each part can be turned off or replaced |
| `class` | class | — | |

Also exported: `splitBlocks(markdown)` (the streaming block splitter) and the types `AiChatMessage`, `AiChatChunk`,
`AiRespond`, `AiToolCall`, `AiCitation`.

## Accessibility

The conversation is a focusable `log` named "Conversation"; an answer is `aria-busy` while it streams, so it is read
once it is complete, not word by word. The field is a labelled Textarea (Enter sends, Shift+Enter breaks the line,
Escape stops a running answer). Every icon button has a name ("Copy", "Regenerate", "Edit message"); the branch switcher
is a group that says "2 of 3"; citation chips are buttons named "Source 1: <title>" that light and scroll to their
card. Tool cards and the reasoning are disclosures (`aria-expanded`). Code blocks keep their own copy button and
`lang`. The "Jump to latest" pill is a button that returns the focus to the log.

## Motion

On the motion engine: a new message rises in, new words fade in while an answer streams, the caret breathes, a tool's
spinner turns into a CheckMark, a lit source card pulses. `motion={false}` / `"none"` or reduced motion keep it still
(the text simply appears); `{ words: false }`, `{ caret: false }` or `{ enter: (el, role) => … }` change one part.

## Composed of

Textarea, IconButton, Button, CopyButton, Chip, Disclosure, JsonView, CodeView, Spinner, CheckMark, Empty, Alert, Avatar
