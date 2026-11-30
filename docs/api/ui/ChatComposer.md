`ChatComposer` is the message box at the bottom of a chat screen. It is one form that holds everything a messenger input
needs: an attach button with a menu (photo, file, location), a text field that grows as you type, an emoji panel, a
reply preview above the field, and a single round button at the end that is a **microphone** while the field is empty
and turns into a **send arrow** as soon as there is text. While a voice message is being recorded it shows a pulsing dot, a running
timer and a live waveform. It sends nothing itself: it calls your `onSend(text)` and `onVoice(ms)` and you do the
networking.

## When to use

- The input of a conversation, usually under a **ChatThread**: **ChatComposer**.
- A plain multi-line text field in a form (a bio, a comment on a settings page): **Textarea**; it has no send button,
  attach menu or recording.
- A comment box with formatting, mentions or uploads of its own: build it from **Textarea** and your own buttons.

## How it works

`ChatComposer` runs once and returns a `<form>`. The text lives in an internal signal; you do not bind it. You react to
three moments:

- **Send.** Enter (without Shift) or the send button submits. The text is trimmed; an empty or whitespace-only message
  is ignored, and so is anything while `disabled`. On success your `onSend(text)` runs, the field is cleared, the emoji
  panel closes and the field gets focus again. Shift+Enter inserts a line break. Enter while an IME composition is
  active (`isComposing`) is not treated as send.
- **Voice.** The round button is a microphone only when `onVoice` is given **and** the field is empty; otherwise it is
  the send arrow, so without `onVoice` there is no recording at all. Pressing the microphone starts a recording: a
  clock counts up, a pulsing dot and a live waveform show, the field and attach button are replaced by a trash button
  ("Cancel recording") and the round button now sends the voice message. Sending calls `onVoice(ms)` with the length
  in milliseconds; recordings of 300 ms or less are discarded. Esc or the trash button drops the recording. The
  component does **not** touch the microphone: capturing audio (MediaRecorder) is your job, started from your handler
  or from your own button.
- **Typing.** `onTyping` is called while the person types, at most once a second, so you can broadcast "typing…".

Other parts: the **emoji** button toggles a ReactionPicker grid; a picked emoji is inserted at the caret (or replaces the
selection). Esc closes the panel. The **reply preview** appears above the field when `replyTo` is `{ name, text }`
(a ReplyQuote with a one-line text and the line "Replying to {name}"); give `onCancelReply` to get a close mark. A
shown reply moves the focus into the field. The **attach** menu is a Menu built from `attachments` and is drawn only
when the list is not empty.

Everything accepts signals or accessors where it can change (`replyTo`, `disabled`, `placeholder`, `labels`, `emoji`,
`motion`). Button colours follow the mode: `sendColor` (default blue, Aktivite) while sending, `micColor` (default
orange, Heyecan) while it is the microphone.

## Props

- `onSend` — required. Called with the trimmed message text.
- `onVoice` — turns on the microphone; called with the recording length (ms) when a voice message is sent.
- `attachments` — items of the attach Menu (`MenuItem[]`: label, icon, `onSelect`…). Empty or missing: no attach button.
- `emoji` — `false` hides the emoji button. Default `true`.
- `replyTo` — `{ name, text }` of the message being answered, or `null`. Shows the reply preview.
- `onCancelReply` — called when the reply preview is closed; also makes the close mark appear. You usually set your
  `$replyTo` back to `null` in it.
- `onTyping` — called while typing, throttled to once per second.
- `placeholder` — the field's placeholder; default "Message" (translated).
- `disabled` — field and buttons stop working; nothing can be sent.
- `labels` — your own texts, each optional: `message`, `emoji`, `attach`, `send`, `record`, `sendVoice`,
  `cancelRecording`, `cancelReply`, `recording`, and `replyingTo: (name) => string` for the reply line. These are the
  accessible names; use them to translate or reword.
- `attachIcon`, `emojiIcon`, `sendIcon`, `micIcon` — replace the icons (an icon from `march/icons`, an emoji or short
  text, or a node). Defaults: plus, smile, arrow, microphone.
- `sendColor`, `micColor` — colour tokens of the round button in its two modes.
- `wave` / `recordingDot` — `false` removes the live waveform / the pulsing dot while recording.
- `motion` — `false` removes the button morph, the reply slide-in, the waveform animation and the dot pulse.
- `class` — extra classes on the form.

## Example

```tsx
import { ChatComposer, ChatThread } from "march/ui";
import { image, file } from "march/icons";

export function Conversation() {
  let $messages: ChatMessage[] = [];
  let $replyTo: { name: string; text: string } | null = null;

  const send = (text: string) => {
    $messages = [...$messages, { id: crypto.randomUUID(), text, mine: true, time: Date.now(), status: "sending" }];
    api.post("/messages", { text, replyTo: $replyTo });
    $replyTo = null; // clear the reply once it is sent
  };

  return (
    <>
      <ChatThread messages={$messages} onReply={(m) => ($replyTo = { name: m.senderName ?? "You", text: m.text ?? "" })} />
      <ChatComposer
        onSend={send}
        onVoice={(ms) => uploadVoice(ms)} // you record the audio; this only reports the length
        attachments={[
          { label: "Photo", icon: image, onSelect: pickPhoto },
          { label: "File", icon: file, onSelect: pickFile },
        ]}
        replyTo={$replyTo}
        onCancelReply={() => ($replyTo = null)}
        onTyping={() => socket.emit("typing")}
      />
    </>
  );
}
```

## Accessibility and keyboard

The field is a labelled `<textarea>` (`labels.message`, default "Message"). Enter sends, Shift+Enter makes a new line,
Esc closes the emoji panel or drops a recording. Every icon-only button (attach, emoji, send / microphone, cancel) is
an IconButton with an accessible name that follows the state: "Send", "Record voice message", "Send voice message". The
emoji button has `aria-expanded`. The recording block has `role="status"` with a screen-reader-only "Recording" text;
the live waveform is decorative.

## Common mistakes

- Giving `onVoice` and expecting the component to record: it only measures time. Start your recorder when the
  microphone is pressed (listen to your own state) and upload in `onVoice`.
- Forgetting to clear `replyTo` after sending: the preview stays. Set it to `null` in your send handler and in
  `onCancelReply`.
- Passing `onSend` a handler that expects an event: it receives the text string.
- Expecting a send button when the field is empty: the round button is the microphone then; it is the send arrow only
  with text (or when there is no `onVoice`).
