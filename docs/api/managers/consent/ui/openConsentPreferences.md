`openConsentPreferences(texts?)` opens the detailed privacy-preferences panel: one card per consent category, each with a
description and a toggle. It returns a Promise that resolves to `true` when the person saved a choice and `false` when the
panel was dismissed. The banner's "Customize" button calls it; so does the gate's "Preferences" button, and you call it from a
"Privacy settings" menu entry.

## Parameters

- `texts` (optional) — `{ title?, text?, policyLabel?, labels? }`, the same `ConsentTexts` as the banner. The panel uses
  `title` (default "Privacy preferences"), `policyLabel`, and `labels` (`lead`, `reject`, `save`, `accept`, `alwaysOn`,
  `withdraw`, `saved(date, version)`).
- Returns `Promise<boolean>`.

## How it works

The panel is a Dialog on wide screens and a bottom Drawer on phones (the viewport manager is imported only here, so the
banner does not carry it). Its content:

- a short lead paragraph and the policy link (when `configureConsent({ policyHref })` is set);
- one card per category from the manager. Required categories (`necessary`) are on and locked with the note "Always on";
  the others start from the current choices;
- when a decision is stored, a line "Saved on <date> (policy version <v>)" with a **Withdraw consent** button, which calls
  `consent.withdraw()` and closes with `true`;
- three buttons: **Reject all** and **Accept all** save that choice at once, **Save choices** saves the toggles as they are.
  Each closes the panel with `true`.

Toggles change a draft only; nothing is saved until one of the buttons is pressed. Dismissing (Esc, the close button, clicking
outside) leaves the stored decision as it was and resolves to `false`.

## Example

```tsx
import { openConsentPreferences } from "march/managers/consent/ui";

// a "Privacy settings" entry in a menu or footer
async function onPrivacySettings() {
  const saved = await openConsentPreferences({ title: "Your privacy" });
  if (saved) showToast("Your choices were saved.");
}
```

## Pitfalls

- The result says whether the person saved, not what they chose; read the choices from `consent.choices()` or `consent.has(...)`.
- Withdrawing also resolves to `true`: the stored record changed.
- The panel needs no mounted `ConsentBanner`; it can be opened from anywhere. Only the banner's own state closes with it.
