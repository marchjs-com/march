`clipboard()` returns the app's clipboard helper: copy text, rich HTML or an image to the system clipboard, read it back,
know when a copy just happened (to flip a button to "Copied!"), keep a short history, and handle paste into an element.
It hides the awkward parts of the browser: the modern async Clipboard API where it exists, a hidden-textarea fallback for
plain text where it does not, and failures reported as a `false` result instead of exceptions.

## When to use

- A "Copy link / Copy code / Copy token" button: `copy` plus the `copied()` signal for feedback.
- Copying formatted content so pasting into a mail or document keeps the formatting: `copy({ text, html })`.
- Letting people paste an image or file into an editor or drop zone: `onPaste`.
- A simple copy button with no logic can use the `copy:text` directive instead (see below).

## How it works

`clipboard()` creates the shared instance on first call. Members:

- `copy(content)`: returns `Promise<boolean>`: `true` on success, `false` if the browser refused (no permission, no
  user gesture, nothing supported); it does not throw. `content` is a string (plain text; falls back to the hidden
  textarea and the old copy command where the async API is missing), `{ text, html? }` (both formats are put on the
  clipboard; without `html` or without async support only `text` is copied), or a `Blob` such as an image (needs
  `ClipboardItem` support). Call it from a click or key handler: browsers require a user gesture.
- `copied()`: **reactive**, `true` for `resetMs` (default 1500 ms) after a successful copy.
- `last()` and `history()`: recent copies, newest first, `{ text, kind: "text" | "html" | "blob", at }`; `historySize`
  (default 10, `0` = none) bounds it. Copying the same text again moves it to the top. For a Blob the text is `[type]`.
  `clearHistory()` empties it. History is in memory and only holds what **this app** copied.
- `read()`: `Promise<string>` with the clipboard text; the browser may ask the person for permission, and it rejects
  when reading is not supported or not allowed.
- `onPaste(el, fn)`: listens for `paste` on `el`, calls `fn({ text, html, files, event })`, and by default calls
  `preventDefault()`; return `false` from `fn` to keep the browser's normal paste. Returns `off`.
- `supported()`: whether `navigator.clipboard.writeText` exists.

Events on the managers channel: `clipboard:copy`, `clipboard:read`, `clipboard:paste`, `clipboard:error`.

**The directive.** `<button copy:text={() => link}>Copy</button>` copies the value on click (read at click time, so a
function stays current). `copy:html={() => ({ text, html })}` copies both formats.

## Example

```tsx
import { clipboard } from "march/managers";

export function CopyToken(props: { token: string }) {
  const c = clipboard();
  return (
    <div>
      <code>{props.token}</code>
      <button on:click={() => c.copy(props.token)}>{() => (c.copied() ? "Copied!" : "Copy")}</button>
    </div>
  );
}

export function ImageDrop() {
  let $src = "";
  // JSX gives a real element, so it can be handed to onPaste
  const box = <div tabindex="0">{() => ($src ? <img src={$src} alt="Pasted" /> : "Paste an image here")}</div> as HTMLElement;
  clipboard().onPaste(box, (p) => {
    const img = p.files.find((f) => f.type.startsWith("image/"));
    if (!img) return false;                 // not an image: let the browser paste normally
    $src = URL.createObjectURL(img);
  });
  return box;
}
```

## Common mistakes

- Calling `copy` from a timer or `load` handler: no user gesture, so it resolves `false`. Always check the result and show
  a message or `announce`.
- `copied()` is global: two copy buttons share it, so both flip. For per-button feedback keep your own signal.
- Expecting `history()` to show what the user copied elsewhere; it only records copies made through March.
- Forgetting that `read()` can prompt or reject; wrap it in `try`.
