`hideConsentBanner()` closes the `ConsentBanner`. The banner calls it itself after every choice (Reject all, Accept all, or
saving in the preferences panel), and you rarely need it in app code. It takes no arguments and returns nothing.

## How it works

It does two things: it turns off the "forced" flag that `showConsentBanner()` sets, and it remembers which stored decision
(the consent record) the banner was closed for. While that same record is stored, the banner stays closed, even for a
banner mounted with `always`. When the record changes (the person withdraws consent, it expires, a new policy `version`
makes it invalid, or a new choice is saved) the banner may appear again. So hiding is not the same as deciding: the function
saves nothing to the consent manager and does not change what `consent.has(...)` returns.

Use it to close the banner from your own button, for example a custom "Not now" control in a page that embeds
the banner `inline`. Think about whether that is a valid choice under your rules: a closed banner with no
decision still means "not allowed" for every optional category.

## Example

```tsx
import { hideConsentBanner } from "march/managers/consent/ui";

// a "Not now" button for a banner mounted with `inline`: close it without recording a decision
const NotNow = () => <button on:click={hideConsentBanner}>Not now</button>;
```

## Pitfalls

- It does not record a decision. After `hideConsentBanner()` alone, `consent.decided()` is still false and optional
  categories are off.
- `consent.rejectAll()` / `acceptAll()` / `save()` already hide the banner, because a valid decision now exists; you do not
  need to call `hideConsentBanner()` after them (only an `always` banner would stay).
- With no mounted `ConsentBanner` it only changes internal state; nothing visible happens.
