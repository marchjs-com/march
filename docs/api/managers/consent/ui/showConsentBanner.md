`showConsentBanner()` brings the `ConsentBanner` back on request, even when the person has already made a decision. It is
what a "Cookie settings" link in a footer calls, and what a demo calls to show the banner again. It takes no arguments and
returns nothing.

## How it works

The banner normally shows only while there is no valid decision. Calling `showConsentBanner()` sets a "forced" flag and
clears the memory of the last closed decision, so a mounted `ConsentBanner` appears at once. It stays up until it is
closed again: any choice made on it (Reject all, Accept all, or saving in the preferences panel) calls
`hideConsentBanner()`, which turns the flag off.

Nothing happens if no `ConsentBanner` is mounted: this function only changes state that a mounted banner reads. It does not
change the stored decision, so `consent.has(...)` keeps its value until the person chooses again.

## Example

```tsx
import { showConsentBanner } from "march/managers/consent/ui";

// a link in the footer that lets people change their mind
const CookieSettings = () => (
  <a href="#cookies" on:click={(e: Event) => { e.preventDefault(); showConsentBanner(); }}>Cookie settings</a>
);
```

## Pitfalls

- It needs a mounted `ConsentBanner`; mount one at the root of the app.
- If you only want the detailed panel, without the bar, call `openConsentPreferences()` instead; it also resolves to
  whether the person saved.
- The banner mounted with `always` is always visible, so this call changes nothing for it.
