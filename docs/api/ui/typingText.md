`typingText(names)` builds the sentence that says who is typing in a conversation, in the active language: "Deniz is
typing…", "Deniz and Ali are typing…", "3 people are typing…". It is the default sentence of **TypingIndicator**,
exported so you can put the same words somewhere else: a chat list row ("typing…" instead of the last message), the
document title of a background tab, a notification.

## Parameters

- `names` — `readonly string[]`, the display names of the people typing right now, in the order you want them named.

## Returns

A string, translated through March's i18n (`t`):

- `[]` → `""` (empty, nothing to say);
- one name → "Deniz is typing…";
- two names → "Deniz and Ali are typing…";
- three or more → "3 people are typing…" (only the number, so the sentence stays short).

The ellipsis is the single character "…". In Turkish the same calls give "Deniz yazıyor…", "Deniz ve Ali yazıyor…",
"3 kişi yazıyor…".

## Example

```tsx
import { typingText } from "march/ui";

function ChatRow(props: { chat: { title: string; last: string; typing: string[] } }) {
  // while someone types, the preview line shows that instead of the last message
  return <li class="chat-row">
    <b>{props.chat.title}</b>
    <span class="preview">{props.chat.typing.length ? typingText(props.chat.typing) : props.chat.last}</span>
  </li>;
}
```

## Common mistakes

- Calling it once and storing the string: it does not update by itself. Call it where it is rendered (inside JSX or a
  computed), so it runs again when the names or the language change.
- Passing user ids or e-mail addresses: the sentence shows exactly what you pass.
- Using it for the live announcement yourself while a TypingIndicator is also on screen: the indicator already
  announces the same sentence, so screen readers would hear it twice.
