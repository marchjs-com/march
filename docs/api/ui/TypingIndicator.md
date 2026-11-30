`TypingIndicator` shows that someone in a conversation is writing: three dots that lift one after another, either in
a small chat bubble or in a line with a sentence such as "Deniz is typing…". You give it the names of the people who
are typing right now; with an empty list it disappears. Screen readers hear the sentence through a polite live region,
even when only the dots are visible.

## When to use

- "Someone is typing" in a chat, a comment box, a shared document: **TypingIndicator**.
- A whole conversation that already shows it under the last message: **ChatThread** (pass its `typing` prop).
- The sentence alone, for your own element (a tab title, a list row): the **typingText()** helper.
- Work in progress that is not a person typing (saving, loading): **Spinner** or **StatusDot**.

## How it works

`TypingIndicator` runs once and returns `<span class="m-typing" role="status" aria-live="polite">`.

- `names` decides visibility: a non-empty array shows it, an empty array hides it (`is-off`, `display: none`) and stops
  the dots. When `names` is not given at all, the dots show without a sentence (someone is typing, unknown who).
- The sentence comes from `label(names)` or, by default, **typingText**: "Deniz is typing…", "Deniz and Ali are
  typing…", "3 people are typing…" (translated). It is always in the DOM for screen readers; it is visible when `text` is
  true, which is the default for `variant="inline"` and not for `"bubble"`.
- `variant="bubble"` (default) puts the dots in a small bubble like a theirs-side ChatBubble (mirrored in right-to-left
  pages); `"inline"` puts dots and sentence on one line, for under a field or in a header.
- The dots are three **StatusDot**s in the local accent (brand blue unless `m:color` gives another). While visible they
  loop on the motion engine, 1.1 s per cycle, 150 ms apart: `motion="lift"` (default) raises each dot and lights it,
  `"fade"` only lights them in turn, `"none"` keeps them still. The loop stops when the list empties or the component is
  removed, and reduced motion is respected.

## Props

- `names` — who is typing, as display names. Plain array or accessor / signal. Empty: hidden.
- `variant` — `"bubble"` (default) or `"inline"`.
- `text` — show the sentence visually. Default: `true` for inline, `false` for bubble (still announced either way).
- `label` — `(names) => string`, your own sentence ("2 writing").
- `dots` — `true` (default), `false` (sentence only), or your own node in place of the dots.
- `motion` — `"lift"` (default), `"fade"`, `"none"`. Applies to the built-in dots only.
- `class` — extra classes on the root.

## Example

```tsx
import { TypingIndicator } from "march/ui";
import { onCleanup } from "march";

function ChatFooter(props: { channel: { onTyping: (fn: (names: string[]) => void) => () => void } }) {
  let $typing: string[] = [];
  // the server tells us who is typing; assign a new array each time
  const stop = props.channel.onTyping((names) => { $typing = names; });
  onCleanup(stop);
  return <footer class="chat-footer">
    <TypingIndicator names={$typing} variant="inline" />
  </footer>;
}
```

## Accessibility and keyboard

The root is a `status` region with `aria-live="polite"`, so when the sentence changes ("Deniz is typing…") screen
readers announce it once at the next pause, without interrupting. The dots are `aria-hidden`. When the list empties the
sentence becomes empty and nothing is announced. It has no keyboard behaviour and is never focused.

## Common mistakes

- Pushing into the same array (`$typing.push(name)`): the signal does not change and the indicator does not update.
  Assign a new array.
- Leaving out `names` to hide it: no `names` means "show the dots"; pass `[]` to hide.
- Passing user ids instead of display names: the sentence then reads "u_81f2 is typing…".
- Setting `motion="none"` for reduced-motion users: not needed; the motion engine already keeps the dots still for them.
