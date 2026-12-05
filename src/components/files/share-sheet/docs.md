# ShareSheet

"Share" done well on every device. Where the system share sheet exists (phones, most desktop browsers) it opens first,
with files too; where it does not, where it fails, or when you ask for it, a bottom sheet of our own takes over: a
preview card of what is shared, the link with Copy, e-mail, text message, a QR code to scan with another device and
your own targets. No third-party scripts, no tracking buttons: a target is a link you build from the data.

```tsx
import { ShareSheet, share } from "march/files";

let $open = false;
<Button icon="lucide:share-2" on:click={() => { $open = true }}>Share</Button>
<ShareSheet bind:open={$open} data={{ title: post.title, text: post.excerpt, url: post.url }}
  targets={[{ id: "board", label: "Post to the board", icon: "lucide:clipboard", onSelect: (d) => postToBoard(d.url) }]}
  onShare={(target) => track("share", target)} />

// the same without the sheet
const result = await share({ title, url }); // "shared" | "cancelled" | "unsupported"
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `open` | `boolean` | | `bind:open`; set back to false when it closes |
| `data` | `{ title, text, url, files }` | | what is shared |
| `native` | `"first"` · `"button"` · `false` | `"first"` | the system sheet before ours, as a "More options" button inside ours, or never |
| `targets` | `{ id, label, icon, href(data) \| onSelect(data) }[]` | | your own places, after the built-in ones |
| `builtIn` | `("email" \| "sms")[]` | both | the built-in targets |
| `qr` | `boolean` | `true` with a url | the QR code target |
| `onShare` | `(target) => void` | | `"native"`, `"copy"`, `"email"`, `"sms"`, `"qr"` or your id |
| `onClose` | `() => void` | | |
| `labels` | `{ title, copy, copied, qr, qrHint, email, sms, more }` | translated | every text |
| `class` | | | on the sheet |

`canShareNative(data)` tells whether the system sheet can take this data (files need `navigator.canShare`);
`share(data)` opens it and says how it ended.

## Accessibility

Our sheet is a Drawer from the bottom: a dialog named "Share", focus moves into it, Escape and the scrim close it and
focus returns to the button that opened it. Every target is a real button with its name under its icon; Copy says
"Link copied" in a live region; the QR code has a text name and a caption. The system sheet is the platform's own.

## Composed of

Drawer (the sheet), CopyButton (the link), QrCode, Button (the targets).
