`Secret` shows a value that must not be read over someone's shoulder, with parts of it masked: an API key
(`sk_l••••••••3456`), a card number (`4111••••••••1111`), a phone number. An eye button shows the whole value and
hides it again; an optional copy button copies the real value without revealing it. While a part is hidden, its
characters are not in the page at all: not in the DOM and not in the accessibility tree. Only the mask is drawn.

## When to use

- Displaying a stored secret, token, key or partly private number: **Secret**.
- Typing a password or a new secret: **PasswordInput** (an input), not Secret.
- Copying a value that is not sensitive (a URL, an ID): **CopyButton** next to plain text, or **CodeView**.
- Need the shown / hidden split for your own drawing (a table cell, a PDF): **secretParts**.

## How it works

`Secret` runs once and returns `span.m-secret` with the text (`span.m-secret-text`), the eye button (an
**IconButton**) and, with `copy`, a **CopyButton**.

- The text is rebuilt whenever `value`, `regions`, `mask`, `maskLength` or `revealed` changes. Hidden parts are cut
  with `secretParts(value, regions)`; each hidden part becomes `span.m-secret-mask` holding the mask characters
  (`aria-hidden`) and a visually hidden text for screen readers ("hidden, 12 characters").
- Regions are `[start, end]` index pairs, `end` not included; a negative index counts from the end; a missing `end`
  means "to the end". Overlapping or touching ranges merge. The default `[[4, -4]]` keeps the first and last four
  characters; if that would hide nothing (a value of 8 characters or fewer), the whole value is hidden.
- Revealed state is a model, like an input value: uncontrolled by default (starts as `revealed` or `false` and the eye
  flips it), two-way with `bind:revealed={$open}`, or controlled with a live `revealed` plus `onRevealChange`.
- When revealed, the root gets `is-revealed` and the full value is one `span.m-secret-shown`.

## Props

- `value` — the value (required). String, `null` / `undefined` (empty) or accessor; it may change live.
- `regions` — hidden ranges, e.g. `[[0, -4]]` (all but the last 4), `[[4, 12]]`, `[[4, 12], [16]]`. Default
  `[[4, -4]]`. Live.
- `mask` — the character drawn for a hidden one. Default `"•"`.
- `maskLength` — how many mask characters each hidden range draws. Default: as many as it hides. A fixed number
  (`6`) also hides how long the value is.
- `revealed` / `bind:revealed` — show the whole value. `setRevealed` is what `bind:` passes; you rarely write it.
- `onRevealChange(revealed)` — called when the eye button shows or hides the value.
- `toggle` — the eye button, default `true`. `false`: no button; the value stays as `revealed` says.
- `copy` — a button that copies the real value, hidden or not. Default `false`.
- `onCopy()` — called after the value was copied.
- `mono` — monospace text, default `true` (keys and numbers line up).
- `size` — `"md"` (default) or `"sm"` (smaller text and `xs` buttons, for tables).
- `labels` — own texts: `show` ("Show"), `hide` ("Hide"), `copy` ("Copy"), `copied` ("Copied"), and
  `hidden(count)` for what screen readers hear. All translated by default.
- `class` — extra classes on the root.

## Events

`onRevealChange(revealed: boolean)` after the eye button is pressed; `onCopy()` after a successful copy.

## Example

```tsx
import { Secret, Button } from "march/ui";

function ApiKeyRow(props: { apiKey: () => string; rotate: () => Promise<void> }) {
  let $show = false;
  return <div class="key-row">
    {/* first 8 shown, the rest masked with a fixed length; the eye writes back into $show */}
    <Secret value={props.apiKey} regions={[[8]]} maskLength={6} copy bind:revealed={$show}
      onCopy={() => console.info("key copied")} />
    <Button size="sm" variant="danger" on:click={props.rotate}>Rotate key</Button>
    {$show ? <p class="warn">Do not share this key.</p> : null}
  </div>;
}

function CardNumber(props: { number: string }) {
  // only the last four digits, no eye button: the full number is never shown here
  return <Secret value={props.number} regions={[[0, -4]]} mask="*" toggle={false} size="sm" />;
}
```

## Accessibility and keyboard

The mask characters are `aria-hidden`; screen readers hear the shown parts and "hidden, N characters" for each hidden
part (`labels.hidden` changes it). The eye is a toggle button: its name says what a press does ("Show" / "Hide") and
`aria-pressed` says whether the value is shown. Both buttons are reachable with Tab and work with Enter and Space.

## Common mistakes

- Treating Secret as protection: the full value is still in your JavaScript (and in the copy button). It keeps the
  value off the screen and out of the DOM, nothing more; do not send secrets to the browser that the person may not
  see.
- Passing `revealed={$show}` without `bind:` or `onRevealChange`: your value wins, so the eye button cannot change it.
- Expecting `maskLength` to hide the length from screen readers too: the spoken text still says how many characters
  are hidden. Give `labels.hidden` a fixed text (`() => "hidden"`) when the length is sensitive.
- Using custom `regions` on very short values: only the default hides a short value whole; `[[4, -4]]` written by hand
  on an 8-character value hides nothing.
