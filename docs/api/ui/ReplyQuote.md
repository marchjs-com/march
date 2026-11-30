`ReplyQuote` is the small box that shows which message is being answered: who wrote it on the first line and a cut of
what they wrote under it, behind a coloured bar on the start edge. It appears in two places in a chat. Inside a message
bubble it is the quote above the answer (and can jump to the original when pressed). Above the message field it is the
"replying to" preview, with a × button to cancel the reply.

## When to use

- A quoted message inside an answer, or the "replying to" strip above a composer: **ReplyQuote**.
- A whole chat message (the quote is drawn for you from its `reply` prop): **ChatBubble**.
- The message field that shows this preview itself: **ChatComposer**.
- Quoting a long passage in an article: a `<blockquote>`; ReplyQuote cuts the text to a few lines on purpose.

## How it works

`ReplyQuote` runs once and returns `<div class="m-reply-quote">`. `name`, `text`, `lines`, `variant`, `bar` and
`closeLabel` accept a value or an accessor and update in place.

- Inside the box: the name (`<b class="m-reply-quote-name">`), then the text through **ClampText**, cut to `lines` lines
  (default 2) with an ellipsis and no "show more". `lines={0}` shows the whole text.
- With `onClick`, the name and text are wrapped in a real `<button>` (jump to the quoted message); otherwise in a plain
  `<span>`.
- `trail` comes after the text (a thumbnail of a quoted photo); the cancel IconButton comes last, only when `onClose`
  is given and `close` is not `false`.
- Colour: the bar and the name use the local accent, brand orange by default (the box sets `data-m-color="brand-orange"`;
  `m:color` on the component replaces it). `variant="inverse"` is for a coloured bubble: a darker translucent box, bar and
  name in the bubble's text colour. `bar={false}` removes the bar.
- Any other attribute you pass (`id`, `data-*`, `aria-*`, `ref`) goes to the box.

## Props

- `name` — the first line: the quoted person ("Deniz"), or your own line ("Replying to Deniz"). Text or node.
- `text` — the quoted text.
- `lines` — lines of the text kept. Default `2`; use `1` for a preview above a field; `0` shows all.
- `variant` — `"soft"` (default, a tinted box) or `"inverse"` (inside a coloured bubble).
- `bar` — `false` removes the coloured bar. Default `true`.
- `onClose` — shows the cancel button and is called when it is pressed.
- `close` — `false` hides the cancel button even with `onClose`; an icon replaces the default ×.
- `closeLabel` — accessible name of the cancel button. Default "Cancel reply" (translated).
- `trail` — content after the text: a photo thumbnail, your own control.
- `onClick` — makes the quote a button; `(event) => void`.
- `class` — extra classes on the box.

## Events

- `onClick(event)` — the quote was pressed (scroll to the original message, highlight it).
- `onClose()` — the cancel button was pressed (clear your "replying to" state).

## Example

```tsx
import { ReplyQuote, Textarea, IconButton } from "march/ui";
import { If } from "march";
import { send } from "march/icons";

interface Msg { id: string; author: string; text: string }

function Composer(props: { replyTo: () => Msg | null; cancelReply: () => void; jumpTo: (id: string) => void;
  send: (text: string) => void }) {
  let $text = "";
  return <div class="composer">
    <If when={props.replyTo()}>{(m) =>
      // the preview: one line of the text, a cancel button, and a jump back to the original
      <ReplyQuote name={`Replying to ${m.author}`} text={m.text} lines={1}
        onClick={() => props.jumpTo(m.id)} onClose={props.cancelReply} />}
    </If>
    <Textarea bind:value={$text} placeholder="Message" />
    <IconButton icon={send} label="Send" on:click={() => { props.send($text); $text = ""; }} />
  </div>;
}
```

## Accessibility and keyboard

The name and the text are plain text, read in order; the clamped text keeps its full content for screen readers. With
`onClick` they form one real button (Tab, Enter, Space). The cancel button is a separate IconButton next to it, never
nested inside the quote button, with its own name ("Cancel reply"). Without `onClick` and `onClose` nothing in it is
focusable.

## Common mistakes

- Writing `color="brand-green"` to change the bar: `color` is not a prop and is dropped; use `m:color="brand-green"`.
- Using the default `soft` look inside your own blue bubble: the name and bar lose contrast. Use `variant="inverse"`
  there (ChatBubble does this for you on your own messages).
- Passing `close={false}` and still expecting `onClose` to run on Escape: the component has no key handling; handle
  Escape in your composer.
- Putting the whole message (with images) into `text`: it is cut to `lines` lines; show a thumbnail through `trail`.
