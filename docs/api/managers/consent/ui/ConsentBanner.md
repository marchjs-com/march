`ConsentBanner` is the cookie and privacy notice of a site: a bar at the bottom of the screen that asks people whether
you may use optional cookies and data uses (preferences, analytics, marketing, third-party content). It reads and writes
the **consent manager** (`consent` from `march/managers/consent`), so the person's decision is stored, versioned and
available to the rest of your code. The banner is only the question; the manager is the memory.

It lives in `march/managers/consent/ui` and is meant to be loaded lazily, because most visits after the first never show
it: `lazy(() => import("march/managers/consent/ui"), { pick: "ConsentBanner" })`.

## When to use

- Any site or app that needs consent for non-essential cookies or tracking (KVKK, GDPR, ePrivacy): **ConsentBanner**,
  mounted once at the root of the app.
- Content that must stay off until consent (an embedded map or video): wrap it in **ConsentGate**.
- A "Cookie settings" link in the footer: call `showConsentBanner()` or `openConsentPreferences()`.
- Only checking a decision in code: `consent.has("analytics")`, no UI.

## How it works

The banner decides by itself whether to show. It shows when the manager has **no valid decision** for the current policy
version, when `showConsentBanner()` was called, or always with `always` (for demos). A decision is not valid when it is
missing, stored for another `version` (`configureConsent({ version })`), older than `maxAgeDays` (365 by default) or
withdrawn.

- **Three equal choices.** "Reject all", "Customize" and "Accept all" sit side by side: refusing is as easy as
  accepting, as the regulations expect. Reject and Accept save the choice (`consent.rejectAll()` /
  `consent.acceptAll()`) and close the banner. "Customize" opens the preferences panel (`openConsentPreferences`): one
  card per category with a toggle; if the person saves, the banner closes. `customize={false}` removes that button.
- **Your own words.** `title` and `text` are the banner's heading and body. The legal wording belongs to the app, so set
  both. `policyLabel` names the privacy-policy link, which appears when you called
  `configureConsent({ policyHref: "/privacy" })` and opens in a new tab. `labels` rewrites the buttons and the panel
  (`reject`, `customize`, `accept`, `save`, `lead`, `alwaysOn`, `withdraw`, `saved(date, version)`). Texts can be strings or
  functions, so they follow your language.
- **Placement.** By default it is drawn through a Portal in the page's toast layer (above the app, at the bottom).
  `inline` draws it in the normal flow where you put it (documentation, demos, tests).
- **After a choice.** The banner stays closed as long as the stored decision stays the same, and returns when the decision
  is withdrawn, expires, or the policy version changes.
- **Categories** come from the manager: `necessary` (always on), `preferences`, `analytics`, `marketing` and
  `thirdParty` by default; change them with `configureConsent({ categories })`.

## Props

`title`, `text`, `policyLabel`, `labels` — texts. `customize` — the Customize button (default true). `always` — show even when
a decision exists. `inline` — render in place. `class` — on the banner.

## Example

```tsx
import { lazy } from "march/lazy";
import { configureConsent, consent } from "march/managers/consent";

configureConsent({ version: "2026-11", policyHref: "/privacy" });

// loaded on demand; most returning visitors never need the banner
const ConsentBanner = lazy(() => import("march/managers/consent/ui"), { pick: "ConsentBanner" });

function App() {
  return <>
    <Router />
    <ConsentBanner
      title="Cookies and privacy"
      text="We use essential cookies to run the site. With your permission we also measure usage to improve it."
      policyLabel="Read the policy"
    />
  </>;
}

// run analytics only while allowed, and stop when consent is withdrawn
consent.whenGranted("analytics", () => startAnalytics());
```

## Accessibility and keyboard

The banner is a labelled `region` (named by `title`) with a level-2 heading. Its buttons are native buttons reached with
Tab; it does not trap focus, so the page stays usable behind it. The preferences panel is a Dialog (a bottom Drawer on
phones) with focus management and Esc to dismiss; required categories show "Always on" and cannot be toggled.

## Common mistakes

- Leaving the default `text`: it is generic and not a legal text. Write your own and keep it in step with your policy.
- Loading analytics before checking consent: use `consent.has()`, `consent.gate()` or `consent.whenGranted()`.
- Changing the policy without raising `version`: nobody is asked again.
- Mounting two banners: both would show. Mount it once.
