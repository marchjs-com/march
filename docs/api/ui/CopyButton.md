`CopyButton` copies a piece of text to the clipboard when pressed and shows that it worked: for a moment its label
changes to "Copied", its icon becomes a tick and it takes the success colour, then it returns to normal. Use it next to
anything people copy rather than retype: an API key, an install command, an invite link, an order number. If the
browser refuses the clipboard (no permission, a page not served over HTTPS), a toast says so, or your `onError`
handles it.

## When to use

- One value to copy with a single press: **CopyButton**.
- A code block with its own copy button already built in: **CodeView** (no extra CopyButton needed).
- Copying is one of several actions on an item: put a `Menu` entry or a plain `Button` whose handler calls
  `navigator.clipboard.writeText` and shows a `toast`; CopyButton is for the dedicated copy control.

## How it works

`CopyButton` keeps one internal signal, "copied". It draws either a `Button` (`variant="ghost"`, `size="sm"`) with a
text label, or, with `iconOnly`, an `IconButton` whose accessible name is the label. On press:

1. It reads `text` **at that moment** (a string, a number or an accessor) and calls
   `navigator.clipboard.writeText(String(text ?? ""))`.
2. On success: "copied" becomes true, `onCopy()` is called, and after `duration` ms (default 1500) "copied" returns to
   false. While copied, the label is `copiedLabel`, the icon is `copiedIcon`, the element gets the class `is-copied`
   and the success text colour (or `copiedColor`); your own `m:color` on the button is the colour the rest of the time and
   comes back when the copied state ends.
3. On failure: unless `errorText` is `false`, a danger toast shows `errorText` (default "Could not copy to the
   clipboard.", translated); then `onError(error)` is called.

The button carries `aria-live="polite"`, so the change of its text or name to "Copied" is announced. Pressing it again
while it shows "Copied" copies again and starts another timer.

## Props

- `text` — required. What is copied: a string, a number, or an accessor read at click time (`text={() => $token}`).
  `null` / `undefined` copy an empty string.
- `label` — the button text, or the accessible name when `iconOnly`. Default "Copy" (translated).
- `copiedLabel` — the text (or name) after a copy. Default "Copied" (translated).
- `iconOnly` — `true` draws an icon button with no visible text. Default `false`.
- `icon` — the copy icon. An icon-only button always has one (default: the copy glyph). A text button shows an icon
  only when you give one; `true` asks for the default glyph.
- `copiedIcon` — the icon after a copy. Default: a tick. `false` keeps the copy icon.
- `copiedColor` — a colour token used while copied (`"brand-blue"`). Without it the success text colour is used.
- `duration` — how long the copied state stays, in milliseconds. Default `1500`. The timer belongs to the component: it
  is cleared when the button is removed.
- `errorText` — text of the failure toast (string or accessor); `false` shows no toast.
- `onCopy()` — called after a successful copy.
- `onError(error)` — called when the clipboard refused.
- `class` — extra classes on the button.

## Events

`onCopy` and `onError` report the result. There is no `onClick` prop: the click is the copy.

## Example

```tsx
import { CopyButton } from "march/ui";
import { link } from "march/icons";

function ApiKeyRow(props: { keyValue: string; inviteUrl: () => string }) {
  return <div class="row">
    <code>{props.keyValue}</code>
    {/* icon-only: the label is the accessible name; it changes to "Copied" */}
    <CopyButton text={props.keyValue} iconOnly label="Copy API key" />
    {/* a text button with an icon, a longer confirmation and no toast on failure */}
    <CopyButton text={props.inviteUrl} icon={link} label="Copy invite link" copiedLabel="Link copied"
      duration={3000} errorText={false} onError={() => alert("Select the link and copy it by hand.")} />
  </div>;
}
```

## Accessibility and keyboard

It is a native button (through Button or IconButton): Tab, Enter and Space work. `aria-live="polite"` announces the
switch to "Copied". An icon-only CopyButton always has an accessible name, and that name changes to the copied label
too. The clipboard API needs a secure context (HTTPS or localhost); on plain HTTP the copy fails and the toast appears.

## Common mistakes

- Passing a value that is not ready yet: `text` is read at click time, so pass an accessor (`text={() => $token}`)
  when the value loads later, not a snapshot taken earlier in plain code.
- Turning off the toast (`errorText={false}`) without an `onError`: a failed copy then looks like nothing happened.
- Using a generic "Copy" label on several icon-only buttons on one screen: name what is copied ("Copy API key").
