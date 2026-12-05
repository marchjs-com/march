# InstallPrompt

"Install this app" at the right moment, for a site that works as an app (a manifest and a service worker:
`march.config.js` › `sw: true`). Chromium browsers fire `beforeinstallprompt` when a site can be installed;
`installPrompt()` catches it (from the moment it is first called: call it at start-up), holds the browser's own mini
bar back, and the component offers it with your app's icon, name, a line and its benefits. Install opens the browser's
dialog. Safari on iPhone and iPad has no such event, so the card shows the two steps instead (Share, then Add to Home
Screen). Once installed, or opened as the app, it shows nothing. "Not now" is remembered for `snooze` days.

```tsx
import { InstallPrompt, installPrompt } from "march/device";

installPrompt();   // in main.tsx, before the page asks for anything

<InstallPrompt appName="Notes" icon="/icon-192.png" description="Works offline and opens in one tap"
  benefits={["Your notes without a connection", "A home screen icon", "Its own window"]}
  onInstall={(outcome) => track("install", outcome)} />
<InstallPrompt variant="button" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `variant` | `"card"` · `"band"` · `"button"` | `"card"` | a floating card, a strip, or one Install button (it stays, showing "Installed") |
| `appName` | `string` | the page title | |
| `description` | `string` | | one line about what it brings |
| `icon` | `string` | a drawn glyph | the app's icon (image address) |
| `benefits` | `string[]` | | a short list (card) |
| `snooze` | `number` | `14` | days "Not now" keeps it away (0: only this visit) |
| `demo` | `"available"` · `"ios"` · `false` | | show it as if the page could be installed (demos, screenshots); Install resolves "accepted" |
| `onInstall` | `(outcome) => void` | | `"accepted"`, `"dismissed"` or `"unavailable"` |
| `onDismiss` | `() => void` | | Not now or × |
| `labels` | `{ title, install, later, close, installed, iosStep1, iosStep2 }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | it rises in |
| `class` | | | |

`installPrompt()` gives `state()` (`"unavailable"`, `"available"`, `"ios"`, `"installed"`) and `prompt()` for your own UI.

## Accessibility

The card and the band are regions named "Install Notes"; Install and Not now are real buttons, × is named "Close".
The Safari steps are an ordered list with their glyphs beside the words. The result ("Installed: open it from your home
screen") is a polite status. It never opens by itself over the page and never blocks it.

## Composed of

Button (Install, Not now), IconButton (×), Picture (the app's icon); the storage manager for the snooze.
